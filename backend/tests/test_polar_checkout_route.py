import json
import unittest
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient
from polar import PolarClientError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth.jwt import create_access_token
from app.database import Base, get_db
from app.main import app
from app.models import Category, Customer, Document, DocumentAccess, Order, Payment

URL = "/api/payments/polar/checkout"
CHECKOUT_URL = "https://sandbox.polar.sh/checkout/example"


class PolarCheckoutRouteTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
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

        self.settings = SimpleNamespace(
            polar_access_token="test-token", polar_product_id="product-1",
            polar_server="sandbox", frontend_base_url="https://shop.example/")
        settings_patch = patch("app.routes.payments.get_settings", return_value=self.settings)
        sdk_patch = patch("polar.v2026_10.Polar")
        settings_patch.start()
        self.sdk = sdk_patch.start()
        self.addCleanup(patch.stopall)
        self.polar = self.sdk.return_value
        self.polar.__enter__.return_value = self.polar
        self.polar.__exit__.return_value = False
        self.polar.checkouts.create.return_value = SimpleNamespace(
            id="checkout-1", url=CHECKOUT_URL)

        with self.Session() as db:
            buyer = Customer(email="buyer@example.com", password_hash="x")
            other = Customer(email="other@example.com", password_hash="x")
            category = Category(name="Notes", slug="notes")
            db.add_all([buyer, other, category])
            db.flush()
            doc = Document(
                title="Doc", slug="doc", category_id=category.id, course="C",
                price=Decimal("9.99"), currency="USD", private_file_path="documents/x.pdf")
            db.add(doc)
            db.flush()
            # The order price deliberately differs from the current document price.
            order = Order(
                customer_email=buyer.email, customer_id=buyer.id, document_id=doc.id,
                amount=Decimal("7.50"), currency="EUR", status="pending")
            db.add(order)
            db.commit()
            self.order_uuid, self.doc_uuid, self.buyer_uuid = order.uuid, doc.uuid, buyer.uuid
            self.other_uuid = other.uuid

        self.client = TestClient(app)

    def auth(self, customer_uuid=None, token_type="customer_access"):
        token = create_access_token(customer_uuid or self.buyer_uuid, token_type=token_type)
        return {"Authorization": f"Bearer {token}"}

    def post(self, body=None, headers=None):
        return self.client.post(
            URL, json={"orderId": self.order_uuid} if body is None else body,
            headers=self.auth() if headers is None else headers)

    def state(self):
        with self.Session() as db:
            order = db.query(Order).one()
            return order.status, db.query(Payment).all(), db.query(DocumentAccess).count()

    def set_order_status(self, status):
        with self.Session() as db:
            db.query(Order).one().status = status
            db.commit()

    def test_route_is_registered(self):
        self.assertIn("post", app.openapi()["paths"][URL])

    def test_creates_checkout_from_order_without_granting_anything(self):
        response = self.post()
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), {"checkoutUrl": CHECKOUT_URL})
        self.sdk.assert_called_once_with("test-token", environment="sandbox")
        sent = self.polar.checkouts.create.call_args.kwargs
        self.assertEqual(sent["prices"]["product-1"], [
            {"amount_type": "fixed", "price_amount": 750, "price_currency": "eur"}])
        self.assertEqual(sent["metadata"], {
            "order_id": self.order_uuid, "document_id": self.doc_uuid})
        self.assertEqual(sent["external_customer_id"], self.buyer_uuid)
        self.assertEqual(
            sent["success_url"], f"https://shop.example/checkout/return/{self.order_uuid}")
        self.assertEqual(sent["return_url"], f"https://shop.example/checkout/{self.doc_uuid}")
        self.polar.__exit__.assert_called_once()

        status, [payment], grants = self.state()
        self.assertEqual((status, payment.status, grants), ("processing", "processing", 0))
        self.assertEqual(payment.provider, "polar")
        self.assertEqual(payment.polar_checkout_id, "checkout-1")
        self.assertEqual(payment.polar_checkout_url, CHECKOUT_URL)
        self.assertIsNone(payment.provider_transaction_id)
        self.assertEqual((payment.amount, payment.currency), (Decimal("7.50"), "EUR"))

    def test_reuses_an_existing_active_polar_checkout(self):
        with self.Session() as db:
            order = db.query(Order).one()
            db.add(Payment(
                order_id=order.id,
                provider="polar",
                idempotency_key="existing-polar-checkout",
                polar_checkout_id="checkout-existing",
                polar_checkout_url=CHECKOUT_URL,
                amount=order.amount,
                currency=order.currency,
                status="processing",
            ))
            db.commit()

        response = self.post()
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), {"checkoutUrl": CHECKOUT_URL})
        self.polar.checkouts.create.assert_not_called()

    def test_does_not_create_a_second_checkout_while_one_is_starting(self):
        with self.Session() as db:
            order = db.query(Order).one()
            db.add(Payment(
                order_id=order.id,
                provider="polar",
                idempotency_key="pending-polar-checkout",
                amount=order.amount,
                currency=order.currency,
                status="pending",
            ))
            db.commit()

        response = self.post()
        self.assertEqual(response.status_code, 409)
        self.polar.checkouts.create.assert_not_called()

    def test_status_poll_cannot_mark_polar_order_paid(self):
        self.assertEqual(self.post().status_code, 200)
        with patch("app.routes.payments.get_provider") as get_provider:
            response = self.client.post(
                f"/api/orders/{self.order_uuid}/status", headers=self.auth())
        self.assertEqual(response.json()["status"], "processing")
        get_provider.assert_not_called()
        self.assertEqual(self.state()[2], 0)

    def test_request_validation(self):
        for body in ({}, {"orderId": 5}, {"orderId": None}):
            with self.subTest(body=body):
                self.assertEqual(self.post(body=body).status_code, 422)
        self.polar.checkouts.create.assert_not_called()

    def test_authentication_and_ownership(self):
        cases = [
            ({}, 401),
            (self.auth(token_type="admin_access"), 401),
            (self.auth(self.other_uuid), 404),
        ]
        for headers, expected in cases:
            with self.subTest(expected=expected):
                self.assertEqual(self.post(headers=headers).status_code, expected)
        self.assertEqual(self.post(body={"orderId": "missing"}).status_code, 404)
        self.polar.checkouts.create.assert_not_called()

    def test_settled_orders_are_rejected(self):
        for status in ("paid", "refunded", "cancelled"):
            with self.subTest(status=status):
                self.set_order_status(status)
                self.assertEqual(self.post().status_code, 409)
        self.polar.checkouts.create.assert_not_called()

    def test_missing_configuration(self):
        for name in ("polar_access_token", "polar_product_id", "frontend_base_url"):
            with self.subTest(name=name):
                original = getattr(self.settings, name)
                setattr(self.settings, name, "")
                self.assertEqual(self.post().status_code, 503)
                setattr(self.settings, name, original)
        self.assertEqual(self.state()[:2], ("pending", []))

    def test_unsupported_currency(self):
        with self.Session() as db:
            db.query(Order).one().currency = "KES"
            db.commit()
        self.assertEqual(self.post().status_code, 400)
        self.assertEqual(self.state()[:2], ("pending", []))

    def test_sdk_failure_is_sanitised(self):
        self.polar.checkouts.create.side_effect = RuntimeError("secret test-token detail")
        with self.assertLogs("coursebase.payments", "ERROR") as logs:
            response = self.post()
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json(), {"message": "Could not start checkout"})
        self.assertNotIn("test-token", "".join(logs.output))
        status, [payment], grants = self.state()
        self.assertEqual((status, payment.status, grants), ("pending", "failed", 0))
        self.assertIsNone(payment.polar_checkout_id)

    def test_refusal_reason_is_logged_without_the_token(self):
        self.polar.checkouts.create.side_effect = PolarClientError(403, json.dumps(
            {"error": "insufficient_scope", "error_description": "test-token lacks a scope"}))
        with self.assertLogs("coursebase.payments", "ERROR") as logs:
            self.assertEqual(self.post().status_code, 502)
        output = "".join(logs.output)
        self.assertIn("status=403", output)
        self.assertIn("insufficient_scope", output)
        self.assertNotIn("test-token", output)

    def test_other_errors_do_not_log_free_text(self):
        self.polar.checkouts.create.side_effect = PolarClientError(400, json.dumps(
            {"error": "BadRequest", "detail": "buyer@example.com"}))
        with self.assertLogs("coursebase.payments", "ERROR") as logs:
            self.post()
        self.assertNotIn("buyer@example.com", "".join(logs.output))


if __name__ == "__main__":
    unittest.main()
