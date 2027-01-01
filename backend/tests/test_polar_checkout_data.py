import unittest
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import Mock, patch

from app.services.polar_checkout import create_checkout_session, create_polar_client
from app.services.polar_checkout_data import build_checkout_data, price_in_minor_units


class PolarCheckoutDataTests(unittest.TestCase):
    def test_client_uses_sandbox_by_default(self):
        with patch("polar.v2026_10.Polar") as sdk:
            client = create_polar_client("example-token")
        sdk.assert_called_once_with("example-token", environment="sandbox")
        self.assertIs(client, sdk.return_value)

    def test_client_rejects_incomplete_configuration(self):
        with self.assertRaises(ValueError):
            create_polar_client("")
        with self.assertRaises(ValueError):
            create_polar_client("example-token", "unknown")

    def test_currency_exponents(self):
        self.assertEqual(price_in_minor_units(Decimal("7.50"), "USD"), 750)
        self.assertEqual(price_in_minor_units(Decimal("850"), "JPY"), 850)
        self.assertEqual(price_in_minor_units(Decimal("1.234"), "KWD"), 1234)

    def test_rejects_unrepresentable_or_unknown_prices(self):
        for amount, currency in [
            (Decimal("1.5"), "JPY"),
            (Decimal("1.234"), "USD"),
            (Decimal("1"), "XXX"),
            (Decimal("0"), "USD"),
            (Decimal("NaN"), "USD"),
        ]:
            with self.subTest(amount=amount, currency=currency):
                with self.assertRaises(ValueError):
                    price_in_minor_units(amount, currency)

    def test_payload_uses_document_price(self):
        payload = build_checkout_data(
            product_id="test-product", order_id="order-1", document_id="doc-1",
            customer_id="customer-1", amount=Decimal("4.25"), currency="USD",
            success_url="https://example.com/checkout/return/order-1",
            return_url="https://example.com/documents/doc-1",
        )
        self.assertEqual(payload["products"], ["test-product"])
        self.assertEqual(payload["prices"]["test-product"], [{
            "amount_type": "fixed", "price_amount": 425, "price_currency": "usd",
        }])
        self.assertEqual(payload["metadata"], {"order_id": "order-1", "document_id": "doc-1"})
        self.assertEqual(payload["external_customer_id"], "customer-1")

    def test_requires_product(self):
        with self.assertRaises(ValueError):
            build_checkout_data(
                product_id="", order_id="order-1", document_id="doc-1",
                customer_id="customer-1", amount=Decimal("2"), currency="USD",
                success_url="https://example.com/success", return_url="https://example.com/return",
            )

    def test_sdk_adapter_returns_session_reference(self):
        client = Mock()
        client.checkouts.create.return_value = SimpleNamespace(
            id="checkout-1", url="https://example.com/checkout"
        )
        session = create_checkout_session(
            client, product_id="product-1", order_id="order-1",
            document_id="doc-1", customer_id="customer-1",
            amount=Decimal("7.50"), currency="USD",
            success_url="https://example.com/success",
            return_url="https://example.com/return",
        )
        self.assertEqual(session.id, "checkout-1")
        self.assertEqual(session.url, "https://example.com/checkout")
        payload = client.checkouts.create.call_args.kwargs
        self.assertEqual(payload["prices"]["product-1"][0]["price_amount"], 750)
        self.assertEqual(payload["metadata"]["order_id"], "order-1")


if __name__ == "__main__":
    unittest.main()
