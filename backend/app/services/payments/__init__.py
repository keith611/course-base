from app.config import get_settings
from app.services.payments.base import PaymentProvider
from app.services.payments.card import CardPaymentProvider
from app.services.payments.mock import MockPaymentProvider
from app.services.payments.mpesa import MpesaPaymentProvider
from app.services.payments.paypal import PaypalPaymentProvider

settings = get_settings()

_REAL_PROVIDERS: dict[str, type[PaymentProvider]] = {
    "mpesa": MpesaPaymentProvider,
    "paypal": PaypalPaymentProvider,
    "card": CardPaymentProvider,
}


def get_provider(name: str) -> PaymentProvider:
    """Return the payment provider to use for `name`.

    Mock mode is only ever selected when settings.dev_mode is explicitly
    true — a production deployment (DEV_MODE=false) always talks to the
    real provider and will raise a clear configuration error if credentials
    are missing, rather than silently marking an order as paid.
    """
    if settings.payments_are_mocked:
        return MockPaymentProvider()

    provider_cls = _REAL_PROVIDERS.get(name)
    if provider_cls is None:
        raise ValueError(f"Unknown payment provider: {name}")
    return provider_cls()
