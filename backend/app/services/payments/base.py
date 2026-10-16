"""Abstract payment provider interface.

Every concrete provider (mock, M-Pesa, PayPal, card) implements this same
shape, so routes/payments.py never branches on which provider it's talking
to beyond picking the right instance. The backend is always the party that
decides whether a payment succeeded — `check_status` (or a verified
webhook) is the only source of truth; nothing here trusts a client-supplied
"it worked".
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class InitiateResult:
    status: str  # "pending" | "processing" | "successful" | "failed"
    provider_transaction_id: str | None = None
    # Provider-specific extras the frontend needs, e.g. a PayPal approval URL
    # or a card processor client secret. Never a raw success/failure claim
    # the frontend could spoof — those are always re-checked server-side.
    extra: dict | None = None
    raw: str | None = None


@dataclass
class StatusResult:
    status: str
    raw: str | None = None


class PaymentProvider(ABC):
    name: str

    @abstractmethod
    def initiate(self, *, order, amount: float, currency: str, meta: dict) -> InitiateResult:
        ...

    @abstractmethod
    def check_status(self, *, provider_transaction_id: str) -> StatusResult:
        ...

    def verify_webhook(self, *, payload: bytes, headers: dict) -> dict:
        """Verify a provider webhook's signature and return its normalized
        event data. Real providers must implement signature verification
        here — never trust an unverified webhook body.
        """
        raise NotImplementedError(f"{self.name} does not implement webhook verification yet")
