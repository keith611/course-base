"""Build checkout data from an existing CourseBase order.

This module performs no I/O and does not create payments or grant access.
Currency exponents are explicit so unsupported currencies cannot be silently
treated as two-decimal currencies.
"""

from decimal import Decimal


_MINOR_UNIT_DIGITS = {
    "USD": 2, "EUR": 2, "GBP": 2, "CAD": 2, "AUD": 2,
    "JPY": 0, "KRW": 0,
    "BHD": 3, "JOD": 3, "KWD": 3, "OMR": 3, "TND": 3,
}


def price_in_minor_units(amount: Decimal, currency: str) -> int:
    """Convert a database Decimal to minor units without rounding."""
    if not isinstance(amount, Decimal) or not amount.is_finite() or amount <= 0:
        raise ValueError("Price must be a positive, finite Decimal")
    digits = _MINOR_UNIT_DIGITS.get(currency.upper())
    if digits is None:
        raise ValueError("Unsupported currency")
    scaled = amount.scaleb(digits)
    if scaled != scaled.to_integral_value():
        raise ValueError("Price has more precision than the currency supports")
    return int(scaled)


def build_checkout_data(
    *,
    product_id: str,
    order_id: str,
    document_id: str,
    customer_id: str,
    amount: Decimal,
    currency: str,
    success_url: str,
    return_url: str,
    customer_email: str | None = None,
) -> dict:
    """Prepare a single-product, fixed-price checkout payload."""
    if not product_id or not product_id.strip():
        raise ValueError("Polar product ID is required")
    data = {
        "products": [product_id],
        "prices": {
            product_id: [{
                "amount_type": "fixed",
                "price_amount": price_in_minor_units(amount, currency),
                "price_currency": currency.lower(),
            }],
        },
        "metadata": {"order_id": order_id, "document_id": document_id},
        "external_customer_id": customer_id,
        "success_url": success_url,
        "return_url": return_url,
        # The webhook requires the full order price.
        "allow_discount_codes": False,
    }
    if customer_email:
        data["customer_email"] = customer_email
    return data
