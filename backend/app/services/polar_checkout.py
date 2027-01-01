"""Polar checkout session adapter. Client lifecycle belongs to the caller."""
from dataclasses import dataclass
from typing import TYPE_CHECKING, Literal

from app.services.polar_checkout_data import build_checkout_data

if TYPE_CHECKING:
    from polar.v2026_10 import Polar


@dataclass(frozen=True)
class PolarCheckoutSession:
    id: str
    url: str


def create_polar_client(
    access_token: str, server: Literal["sandbox", "production"] = "sandbox"
) -> "Polar":
    """Create the SDK client for the selected Polar environment."""
    from polar.v2026_10 import Polar

    if not access_token.strip():
        raise ValueError("Polar access token is required")
    if server not in ("sandbox", "production"):
        raise ValueError("Unsupported Polar server")
    return Polar(access_token, environment=server)


def create_checkout_session(client: "Polar", **checkout_data) -> PolarCheckoutSession:
    """Create a hosted session using the fixed-price checkout payload."""
    checkout = client.checkouts.create(**build_checkout_data(**checkout_data))
    return PolarCheckoutSession(id=str(checkout.id), url=str(checkout.url))
