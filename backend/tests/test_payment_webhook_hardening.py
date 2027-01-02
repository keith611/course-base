import unittest
from datetime import datetime, timedelta
from types import SimpleNamespace
from unittest.mock import patch

from app.models import Document, DocumentAccess, Order, Payment
from tests.test_polar_checkout_route import PolarCheckoutRouteTests


class GenericPaymentWebhookHardeningTests(PolarCheckoutRouteTests):
    def setUp(self):
        super().setUp()
        self.receipt = patch("app.routes.payments.send_purchase_receipt").start()

    def add_payment(self, *, payment_status="pending", order_status="pending", with_access=False):
        with self.Session() as db:
            order = db.query(Order).one()
            order.status = order_status
            payment = Payment(
                order_id=order.id,
                provider="test",
                idempotency_key=f"generic-{payment_status}-{order_status}",
                provider_transaction_id="test-provider-transaction",
                amount=order.amount,
                currency=order.currency,
                status=payment_status,
            )
            db.add(payment)
            if with_access:
                db.add(DocumentAccess(
                    order_id=order.id,
                    document_id=order.document_id,
                    customer_email=order.customer_email,
                    access_token="generic-test-access",
                    expires_at=datetime.utcnow() + timedelta(hours=1),
                    download_limit=5,
                    download_count=0,
                ))
            db.commit()

    def send_event(self, status):
        event = {
            "provider_transaction_id": "test-provider-transaction",
            "status": status,
        }
        provider = SimpleNamespace(
            verify_webhook=lambda **kwargs: event,
        )
        with patch("app.routes.payments.get_provider", return_value=provider):
            return self.client.post("/api/payments/webhook/test", content=b"{}")

    def test_successful_webhook_grants_access_once(self):
        self.add_payment()
        response = self.send_event("successful")
        self.assertEqual(response.status_code, 200, response.text)
        with self.Session() as db:
            order = db.query(Order).one()
            self.assertEqual(order.status, "paid")
            self.assertEqual(db.query(DocumentAccess).count(), 1)
            self.assertEqual(db.query(Payment).one().status, "successful")

    def test_duplicate_success_on_paid_order_does_not_grant_extra_access(self):
        self.add_payment(order_status="paid")
        response = self.send_event("successful")
        self.assertEqual(response.status_code, 200, response.text)
        with self.Session() as db:
            self.assertEqual(db.query(Order).one().status, "paid")
            self.assertEqual(db.query(DocumentAccess).count(), 0)
            self.assertEqual(db.query(Document).count(), 1)

    def test_late_success_does_not_reopen_refunded_order(self):
        self.add_payment(order_status="refunded")
        response = self.send_event("successful")
        self.assertEqual(response.status_code, 200, response.text)
        with self.Session() as db:
            self.assertEqual(db.query(Order).one().status, "refunded")
            self.assertEqual(db.query(DocumentAccess).count(), 0)

    def test_full_refund_expires_existing_access(self):
        self.add_payment(payment_status="successful", order_status="paid", with_access=True)
        response = self.send_event("refunded")
        self.assertEqual(response.status_code, 200, response.text)
        with self.Session() as db:
            self.assertEqual(db.query(Order).one().status, "refunded")
            access = db.query(DocumentAccess).one()
            self.assertLessEqual(access.expires_at, datetime.utcnow())


# The inherited Polar checkout tests run in their own test class.
for _name in [name for name in dir(PolarCheckoutRouteTests) if name.startswith("test_")]:
    setattr(GenericPaymentWebhookHardeningTests, _name, None)


if __name__ == "__main__":
    unittest.main()
