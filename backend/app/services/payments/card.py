"""Card (Visa/Mastercard) payment provider — Stripe-compatible architecture.

Requires CARD_PROCESSOR_SECRET_KEY. The frontend never collects raw card
numbers itself: it uses the processor's hosted fields/SDK with the client
secret this returns, and this backend only ever sees a payment intent ID.
"""
import httpx

from app.config import get_settings
from app.services.payments.base import InitiateResult, PaymentProvider, StatusResult

settings = get_settings()

STRIPE_BASE_URL = "https://api.stripe.com/v1"


class CardPaymentProvider(PaymentProvider):
    name = "card"

    def _require_config(self) -> None:
        if not settings.card_processor_secret_key:
            raise RuntimeError(
                "Card payments are not configured — set CARD_PROCESSOR_SECRET_KEY in .env "
                "to enable real card payments."
            )

    def initiate(self, *, order, amount: float, currency: str, meta: dict) -> InitiateResult:
        self._require_config()
        resp = httpx.post(
            f"{STRIPE_BASE_URL}/payment_intents",
            auth=(settings.card_processor_secret_key, ""),
            data={
                "amount": int(round(amount * 100)),  # minor units
                "currency": currency.lower(),
                "payment_method_types[]": "card",
                "metadata[order_uuid]": order.uuid,
            },
            timeout=15,
        )
        resp.raise_for_status()
        data = resp.json()
        return InitiateResult(
            status="processing",
            provider_transaction_id=data.get("id"),
            extra={"clientSecret": data.get("client_secret")},
            raw=str(data),
        )

    def check_status(self, *, provider_transaction_id: str) -> StatusResult:
        self._require_config()
        resp = httpx.get(
            f"{STRIPE_BASE_URL}/payment_intents/{provider_transaction_id}",
            auth=(settings.card_processor_secret_key, ""),
            timeout=15,
        )
        resp.raise_for_status()
        data = resp.json()
        status = data.get("status")  # requires_payment_method | processing | succeeded | canceled
        mapped = {"succeeded": "successful", "canceled": "failed"}.get(status, "processing")
        return StatusResult(status=mapped, raw=str(data))

    def verify_webhook(self, *, payload: bytes, headers: dict) -> dict:
        # Production implementation must verify the Stripe-Signature header
        # against CARD_PROCESSOR_WEBHOOK_SECRET before trusting this payload
        # (see stripe.Webhook.construct_event in the real Stripe SDK).
        raise NotImplementedError("Card webhook signature verification requires CARD_PROCESSOR_WEBHOOK_SECRET to be set")
