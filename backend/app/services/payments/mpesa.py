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
DARAJA_BASE_URL = "https://sandbox.safaricom.co.ke" if not settings.is_production else "https://api.safaricom.co.ke"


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
        self._require_config()
        token = self._get_access_token()
        timestamp = datetime.utcnow().strftime("%Y%m%d%H%M%S")
        password = base64.b64encode(
            f"{settings.mpesa_shortcode}{settings.mpesa_passkey}{timestamp}".encode()
        ).decode()
        response = httpx.post(
            f"{DARAJA_BASE_URL}/mpesa/stkpushquery/v1/query",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "BusinessShortCode": settings.mpesa_shortcode,
                "Password": password,
                "Timestamp": timestamp,
                "CheckoutRequestID": provider_transaction_id,
            },
            timeout=15,
        )
        response.raise_for_status()
        data = response.json()
        return self._status_from_query(data, provider_transaction_id)

    def verify_webhook(self, *, payload: bytes, headers: dict) -> dict:
        import json

        body = json.loads(payload)
        result = body.get("Body", {}).get("stkCallback", {})
        checkout_request_id = result.get("CheckoutRequestID")
        if not checkout_request_id:
            raise ValueError("M-Pesa callback is missing CheckoutRequestID")
        query = self.check_status(provider_transaction_id=checkout_request_id)
        return {
            "provider_transaction_id": checkout_request_id,
            "status": query.status,
            "raw": {"callback": body, "verified_status": query.raw},
        }

    @staticmethod
    def _status_from_query(data: dict, provider_transaction_id: str) -> StatusResult:
        if data.get("CheckoutRequestID") != provider_transaction_id:
            raise ValueError(
                "M-Pesa status response does not match the transaction")
        result_code = data.get("ResultCode")
        if result_code is None:
            status = "processing"
        else:
            try:
                status = "successful" if int(result_code) == 0 else "failed"
            except (TypeError, ValueError) as error:
                raise ValueError(
                    "M-Pesa returned an invalid result code") from error
        return StatusResult(status=status, raw=str(data))
