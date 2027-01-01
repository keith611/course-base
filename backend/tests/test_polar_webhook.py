import base64
import hashlib
import hmac
import json
import time
import unittest
from datetime import datetime, timedelta
from unittest.mock import patch

from app.models import Document, DocumentAccess, Order, Payment
from tests.test_polar_checkout_route import PolarCheckoutRouteTests

SECRET = "test-webhook-secret"
HOOK = "/api/payments/polar/webhook"


class PolarWebhookTests(PolarCheckoutRouteTests):
    def setUp(self):
        super().setUp()
        self.settings.polar_webhook_secret = SECRET
        self.settings.frontend_url = "https://shop.example"
        patch("app.routes.polar_webhook.get_settings", return_value=self.settings).start()
        self.receipt = patch("app.routes.polar_webhook.send_purchase_receipt").start()
        self.assertEqual(self.post().status_code, 200)

    def event(self, kind="order.paid", **changes):
        data = {"id": "polar-order-1", "checkout_id": "checkout-1", "status": "paid",
                "paid": True, "currency": "eur", "subtotal_amount": 750,
                "discount_amount": 0, "total_amount": 900,
                "metadata": {"order_id": self.order_uuid}}
        data.update(changes)
        return {"type": kind, "data": data}

    def send(self, event, secret=SECRET, age=0):
        body = json.dumps(event)
        stamp = int(time.time()) - age
        digest = hmac.new(secret.encode(), f"msg-1.{stamp}.{body}".encode(), hashlib.sha256)
        return self.client.post(HOOK, content=body, headers={
            "webhook-id": "msg-1", "webhook-timestamp": str(stamp),
            "webhook-signature": "v1," + base64.b64encode(digest.digest()).decode()})

    def snapshot(self):
        with self.Session() as db:
            access = db.query(DocumentAccess).first()
            return (db.query(Order).one().status, db.query(DocumentAccess).count(),
                    db.query(Document).one().purchase_count, access)

    def refund(self, **changes):
        return self.send(self.event("order.refunded", status="refunded", **changes))

    def test_paid_event_grants_access_once(self):
        self.assertEqual(self.send(self.event()).json()["result"], "paid")
        self.assertEqual(self.send(self.event()).json()["result"], "already processed")
        status, grants, sales, access = self.snapshot()
        self.assertEqual((status, grants, sales), ("paid", 1, 1))
        self.receipt.assert_called_once()
        response = self.client.get(f"/api/orders/{self.order_uuid}/access", headers=self.auth())
        self.assertEqual(response.json()["accessToken"], access.access_token)

    def test_tax_inclusive_total_is_accepted(self):
        event = self.event(subtotal_amount=620, total_amount=750)
        self.assertEqual(self.send(event).json()["result"], "paid")

    def test_unverified_events_change_nothing(self):
        self.assertEqual(self.send(self.event(), secret="wrong").status_code, 403)
        self.assertEqual(self.send(self.event(), age=3600).status_code, 403)
        self.assertEqual(self.client.post(HOOK, json=self.event()).status_code, 403)
        self.settings.polar_webhook_secret = ""
        self.assertEqual(self.send(self.event()).status_code, 503)
        self.assertEqual(self.snapshot()[:3], ("processing", 0, 0))

    def test_mismatched_events_change_nothing(self):
        for changes in ({"subtotal_amount": 1, "total_amount": 1}, {"currency": "usd"},
                        {"discount_amount": 100}, {"paid": False},
                        {"metadata": {"order_id": "other"}}):
            with self.subTest(changes=changes), self.assertLogs("coursebase.payments", "ERROR"):
                self.assertEqual(
                    self.send(self.event(**changes)).json()["result"], "needs review")
        with self.assertLogs("coursebase.payments", "ERROR"):
            self.send(self.event(checkout_id="unknown"))
        self.assertEqual(self.send(self.event("order.created")).json()["result"], "ignored")
        self.assertEqual(self.snapshot()[:3], ("processing", 0, 0))

    def test_full_refund_revokes_access_and_cannot_be_replayed(self):
        self.send(self.event())
        self.assertEqual(self.refund().json()["result"], "refunded")
        self.assertEqual(self.send(self.event()).json()["result"], "already refunded")
        status, _, _, access = self.snapshot()
        self.assertEqual(status, "refunded")
        self.assertEqual(self.client.get(f"/api/access/{access.access_token}").status_code, 410)

    def test_partial_refund_keeps_access(self):
        self.send(self.event())
        self.send(self.event("order.refunded", status="partially_refunded"))
        self.assertEqual(self.snapshot()[0], "paid")

    def test_refunding_a_double_payment_keeps_access(self):
        with self.Session() as db:
            order = db.query(Order).one()
            db.add(Payment(order_id=order.id, provider="polar", idempotency_key="second",
                           polar_checkout_id="checkout-2", amount=order.amount,
                           currency=order.currency, status="processing"))
            db.commit()
        self.send(self.event())
        second = {"checkout_id": "checkout-2", "id": "polar-order-2"}
        with self.assertLogs("coursebase.payments", "ERROR"):
            self.assertEqual(
                self.send(self.event(**second)).json()["result"], "duplicate payment")
        self.refund(**second)
        self.assertEqual(self.snapshot()[:3], ("paid", 1, 1))

    def test_expired_access_is_renewed_without_resetting_downloads(self):
        self.send(self.event())
        with self.Session() as db:
            access = db.query(DocumentAccess).one()
            access.expires_at = datetime.utcnow() - timedelta(hours=1)
            access.download_count = 3
            db.commit()
        response = self.client.get(f"/api/orders/{self.order_uuid}/access", headers=self.auth())
        access = self.snapshot()[3]
        self.assertEqual(response.json()["accessToken"], access.access_token)
        self.assertGreater(access.expires_at, datetime.utcnow())
        self.assertEqual(access.download_count, 3)


# Keep the inherited checkout tests from running a second time here.
for _name in [n for n in dir(PolarCheckoutRouteTests) if n.startswith("test_")]:
    setattr(PolarWebhookTests, _name, None)
del PolarCheckoutRouteTests


if __name__ == "__main__":
    unittest.main()
