"""M-Pesa (Safaricom Daraja API) payment provider.

This is the real integration architecture (STK Push + callback verification)
wired to Daraja's REST API. It requires MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET,
MPESA_SHORTCODE, MPESA_PASSKEY and MPESA_CALLBACK_URL to be configured — without
them it refuses to run rather than pretending to succeed. See README.md
"Enabling real payments" for setup steps.
"""
import base64
from datetime import datetime

import httpx

from app.config import get_settings
from app.services.payments.base import InitiateResult, PaymentProvider, StatusResult

settings = get_settings()

# Points at the Daraja sandbox while DEV_MODE is on; switch to the
# production host (api.safaricom.co.ke) once real shortcode/passkey
# credentials for production are configured.
DARAJA_BASE_URL = "https://sandbox.safaricom.co.ke" if settings.dev_mode else "https://api.safaricom.co.ke"


class MpesaPaymentProvider(PaymentProvider):
    name = "mpesa"

    def _require_config(self) -> None:
        missing = [
            k for k, v in {
                "MPESA_CONSUMER_KEY": settings.mpesa_consumer_key,
                "MPESA_CONSUMER_SECRET": settings.mpesa_consumer_secret,
                "MPESA_SHORTCODE": settings.mpesa_shortcode,
                "MPESA_PASSKEY": settings.mpesa_passkey,
                "MPESA_CALLBACK_URL": settings.mpesa_callback_url,
            }.items() if not v
        ]
        if missing:
            raise RuntimeError(
                f"M-Pesa is not configured — missing: {', '.join(missing)}. "
                f"Set these in .env to enable real M-Pesa payments."
            )

    def _get_access_token(self) -> str:
        credentials = base64.b64encode(
            f"{settings.mpesa_consumer_key}:{settings.mpesa_consumer_secret}".encode()
        ).decode()
        resp = httpx.get(
            f"{DARAJA_BASE_URL}/oauth/v1/generate?grant_type=client_credentials",
            headers={"Authorization": f"Basic {credentials}"},
            timeout=15,
        )
        resp.raise_for_status()
        return resp.json()["access_token"]

    def initiate(self, *, order, amount: float, currency: str, meta: dict) -> InitiateResult:
        self._require_config()
        phone = meta.get("phone")
        if not phone:
            raise ValueError("M-Pesa payment requires a phone number")

        token = self._get_access_token()
        timestamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
        password = base64.b64encode(
            f"{settings.mpesa_shortcode}{settings.mpesa_passkey}{timestamp}".encode()
        ).decode()

        resp = httpx.post(
            f"{DARAJA_BASE_URL}/mpesa/stkpush/v1/processrequest",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "BusinessShortCode": settings.mpesa_shortcode,
                "Password": password,
                "Timestamp": timestamp,
                "TransactionType": "CustomerPayBillOnline",
                "Amount": int(round(amount)),
                "PartyA": phone,
                "PartyB": settings.mpesa_shortcode,
                "PhoneNumber": phone,
                "CallBackURL": settings.mpesa_callback_url,
                "AccountReference": order.uuid,
                "TransactionDesc": f"Order {order.uuid}",
            },
            timeout=15,
        )
        resp.raise_for_status()
        data = resp.json()
        return InitiateResult(
            status="processing",
            provider_transaction_id=data.get("CheckoutRequestID"),
            extra={"customer_message": data.get("CustomerMessage")},
            raw=str(data),
        )

    def check_status(self, *, provider_transaction_id: str) -> StatusResult:
        # In production, status is normally driven by the callback (see
        # verify_webhook) rather than polling — this exists as a fallback.
        self._require_config()
        raise NotImplementedError(
            "M-Pesa status should be driven by the callback URL "
            "(POST /api/payments/webhook/mpesa) rather than polling."
        )

    def verify_webhook(self, *, payload: bytes, headers: dict) -> dict:
        # Daraja callbacks aren't signed the way Stripe/PayPal webhooks are;
        # verification instead relies on only accepting requests from
        # Safaricom's published IP ranges and matching the CheckoutRequestID
        # back to a pending payment record. Implement that network-level
        # check at the infrastructure layer (e.g. a reverse proxy allowlist)
        # before this handler is reached.
        import json

        body = json.loads(payload)
        result = body.get("Body", {}).get("stkCallback", {})
        success = result.get("ResultCode") == 0
        return {
            "provider_transaction_id": result.get("CheckoutRequestID"),
            "status": "successful" if success else "failed",
            "raw": body,
        }
