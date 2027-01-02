import io
import unittest
import zipfile
from datetime import datetime, timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import (
    Category, Customer, Document, DocumentAccess, Order, RecoveryToken,
)
from app.routes.admin_documents import _validate_upload_content


class SecurityHardeningTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(engine)
        self.addCleanup(engine.dispose)
        self.Session = sessionmaker(bind=engine, autoflush=False)

        def override_db():
            db = self.Session()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_db
        self.addCleanup(app.dependency_overrides.clear)
        self.client = TestClient(app)

        with self.Session() as db:
            customer = Customer(email="buyer@example.com", password_hash="x")
            category = Category(name="Notes", slug="notes")
            db.add_all([customer, category])
            db.flush()
            document = Document(
                title="Test document",
                slug="test-document",
                category_id=category.id,
                course="Computer Science",
                price=Decimal("10.00"),
                currency="USD",
                private_file_path="documents/test.pdf",
            )
            db.add(document)
            db.flush()
            order = Order(
                customer_email=customer.email,
                customer_id=customer.id,
                document_id=document.id,
                amount=Decimal("10.00"),
                currency="USD",
                status="paid",
            )
            db.add(order)
            db.flush()
            recovery = RecoveryToken(
                email=customer.email,
                token="one-time-test-token",
                expires_at=datetime.utcnow() + timedelta(minutes=10),
            )
            access = DocumentAccess(
                order_id=order.id,
                document_id=document.id,
                customer_email=customer.email,
                access_token="test-access-token",
                expires_at=datetime.utcnow() + timedelta(hours=1),
                download_limit=2,
                download_count=0,
            )
            db.add_all([recovery, access])
            db.commit()
            self.order_id = order.id

    def test_recovery_get_does_not_consume_token(self):
        response = self.client.get("/api/orders/recover/one-time-test-token")
        self.assertEqual(response.status_code, 405)
        with self.Session() as db:
            token = db.query(RecoveryToken).one()
            self.assertIsNone(token.used_at)

    def test_recovery_email_requests_are_throttled(self):
        with self.Session() as db:
            db.query(RecoveryToken).delete()
            db.commit()
        settings = SimpleNamespace(
            frontend_url="https://shop.example",
            recovery_token_expiry_minutes=30,
        )
        with patch("app.routes.orders.settings", settings), patch(
            "app.routes.orders.send_recovery_link"
        ) as send_link:
            responses = [
                self.client.post(
                    "/api/orders/recover",
                    json={"email": "buyer@example.com"},
                )
                for _ in range(4)
            ]
        self.assertTrue(all(response.status_code == 200 for response in responses))
        self.assertEqual(send_link.call_count, 3)
        with self.Session() as db:
            self.assertEqual(db.query(RecoveryToken).count(), 3)

    def test_recovery_post_claims_token_once(self):
        settings = SimpleNamespace(
            access_token_expiry_hours=24,
            access_token_download_limit=5,
        )
        with patch("app.routes.orders.settings", settings):
            first = self.client.post("/api/orders/recover/one-time-test-token")
            second = self.client.post("/api/orders/recover/one-time-test-token")
        self.assertEqual(first.status_code, 200, first.text)
        self.assertEqual(len(first.json()), 1)
        self.assertEqual(second.status_code, 410)
        with self.Session() as db:
            token = db.query(RecoveryToken).one()
            self.assertIsNotNone(token.used_at)
            self.assertEqual(db.query(DocumentAccess).count(), 1)

    def test_failed_recovery_grant_does_not_consume_token(self):
        settings = SimpleNamespace(
            access_token_expiry_hours=24,
            access_token_download_limit=5,
        )
        with patch("app.routes.orders.settings", settings), patch(
            "app.routes.orders.ensure_order_access",
            side_effect=RuntimeError("simulated access grant failure"),
        ):
            with self.assertRaises(RuntimeError):
                self.client.post("/api/orders/recover/one-time-test-token")
        with self.Session() as db:
            token = db.query(RecoveryToken).one()
            self.assertIsNone(token.used_at)
            self.assertEqual(db.query(DocumentAccess).count(), 1)

    def test_download_limit_is_enforced(self):
        with patch(
            "app.routes.access.generate_signed_url",
            return_value="https://signed.example/document",
        ):
            first = self.client.get("/api/access/test-access-token/download", follow_redirects=False)
            second = self.client.get("/api/access/test-access-token/download", follow_redirects=False)
            third = self.client.get("/api/access/test-access-token/download", follow_redirects=False)
        self.assertEqual(first.status_code, 307)
        self.assertEqual(second.status_code, 307)
        self.assertEqual(third.status_code, 403)
        with self.Session() as db:
            access = db.query(DocumentAccess).one()
            self.assertEqual(access.download_count, 2)

    def test_failed_storage_signing_does_not_consume_download(self):
        with patch(
            "app.routes.access.generate_signed_url",
            side_effect=RuntimeError("simulated storage outage"),
        ):
            response = self.client.get("/api/access/test-access-token/download")
        self.assertEqual(response.status_code, 503)
        with self.Session() as db:
            access = db.query(DocumentAccess).one()
            self.assertEqual(access.download_count, 0)

    def test_access_is_revoked_when_order_is_refunded(self):
        with self.Session() as db:
            order = db.query(Order).one()
            order.status = "refunded"
            db.commit()
        response = self.client.get("/api/access/test-access-token")
        self.assertEqual(response.status_code, 410)

    def test_pdf_upload_requires_pdf_signature(self):
        _validate_upload_content(".pdf", b"%PDF-1.7 test")
        with self.assertRaises(Exception):
            _validate_upload_content(".pdf", b"not a PDF")

    def test_docx_upload_requires_a_valid_office_archive(self):
        _validate_upload_content(".docx", self._docx_bytes())
        with self.assertRaises(Exception):
            _validate_upload_content(".docx", b"not a zip archive")

    @staticmethod
    def _docx_bytes():
        output = io.BytesIO()
        with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("[Content_Types].xml", "<Types/>")
            archive.writestr("word/document.xml", "<document/>")
        return output.getvalue()


if __name__ == "__main__":
    unittest.main()
