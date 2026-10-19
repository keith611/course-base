"""PayPal payment provider.

Real integration architecture against PayPal's Orders v2 API. Requires
PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET — without them it refuses to run
rather than pretending to succeed.
"""
import httpx

from app.config import get_settings
from app.services.payments.base import InitiateResult, PaymentProvider, StatusResult

settings = get_settings()

PAYPAL_BASE_URL = "https://api-m.sandbox.paypal.com" if settings.paypal_env == "sandbox" and not settings.is_production else "https://api-m.paypal.com"


class PaypalPaymentProvider(PaymentProvider):
    name = "paypal"

    def _require_config(self) -> None:
        if not settings.paypal_client_id or not settings.paypal_client_secret:
            raise RuntimeError(
                "PayPal is not configured — set PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET in .env "
                "to enable real PayPal payments."
            )

    def _get_access_token(self) -> str:
        resp = httpx.post(
            f"{PAYPAL_BASE_URL}/v1/oauth2/token",
            auth=(settings.paypal_client_id, settings.paypal_client_secret),
            data={"grant_type": "client_credentials"},
            timeout=15,
        )
        resp.raise_for_status()
        return resp.json()["access_token"]

    def initiate(self, *, order, amount: float, currency: str, meta: dict) -> InitiateResult:
        self._require_config()
        token = self._get_access_token()

        resp = httpx.post(
            f"{PAYPAL_BASE_URL}/v2/checkout/orders",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "intent": "CAPTURE",
                "purchase_units": [{
                    "reference_id": order.uuid,
                    "amount": {"currency_code": currency, "value": f"{amount:.2f}"},
                }],
                "application_context": {
                    "return_url": f"{settings.frontend_url}/pay/{order.id}/success",
                    "cancel_url": f"{settings.frontend_url}/pay/{order.id}/failed",
                },
            },
            timeout=15,
        )
        resp.raise_for_status()
        data = resp.json()
        approval_url = next((l["href"] for l in data.get(
            "links", []) if l.get("rel") == "approve"), None)

        return InitiateResult(
            status="processing",
            provider_transaction_id=data.get("id"),
            extra={"approvalUrl": approval_url},
            raw=str(data),
        )

    def check_status(self, *, provider_transaction_id: str) -> StatusResult:
        self._require_config()
        token = self._get_access_token()
        resp = httpx.get(
            f"{PAYPAL_BASE_URL}/v2/checkout/orders/{provider_transaction_id}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=15,
        )
        resp.raise_for_status()
        data = resp.json()
        status = data.get("status")  # CREATED | APPROVED | COMPLETED | VOIDED
        mapped = {"COMPLETED": "successful",
                  "VOIDED": "failed"}.get(status, "processing")
        return StatusResult(status=mapped, raw=str(data))

    def verify_webhook(self, *, payload: bytes, headers: dict) -> dict:
        # Production implementation must call PayPal's
        # /v1/notifications/verify-webhook-signature endpoint with the
        # transmission headers before trusting this payload.
        raise NotImplementedError(
            "PayPal webhook signature verification requires PAYPAL credentials to be set")
