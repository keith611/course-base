"""Mock payment provider — development/test mode only.

Used whenever settings.payments_are_mocked is True (i.e. DEV_MODE=true).
It never runs in a real production deployment: app/services/payments/__init__.py
refuses to select this provider unless dev_mode is explicitly on, so a
misconfigured production environment can't silently "pay" for free.
"""
import uuid

from app.services.payments.base import InitiateResult, PaymentProvider, StatusResult


class MockPaymentProvider(PaymentProvider):
    name = "mock"

    def initiate(self, *, order, amount: float, currency: str, meta: dict) -> InitiateResult:
        return InitiateResult(
            status="processing",
            provider_transaction_id=f"MOCK-{uuid.uuid4().hex[:12]}",
            extra={"note": "Mock payment — always succeeds. Never used outside dev/test."},
        )

    def check_status(self, *, provider_transaction_id: str) -> StatusResult:
        # Simulates the provider confirming payment. Always successful so the
        # full order -> access -> download flow can be exercised end to end
        # without real payment credentials.
        return StatusResult(status="successful")
