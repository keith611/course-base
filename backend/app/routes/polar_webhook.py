"""Polar webhook: the only path that marks a Polar order paid.

Nothing here trusts the browser. Events are signature-checked, matched to a
checkout this backend created, and checked against the stored amount.
"""
import json
import logging
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from polar.webhooks import (
    PolarWebhookError,
    PolarWebhookUnknownTypeError,
    PolarWebhookVerificationError,
    validate_event,
)
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import Document, DocumentAccess, Order, OrderStatus, Payment, PaymentStatus
from app.routes.orders import ensure_order_access
from app.services.email import send_purchase_receipt
from app.services.polar_checkout_data import price_in_minor_units

router = APIRouter(prefix="/api", tags=["payments"])
logger = logging.getLogger("coursebase.payments")

_EVENTS = frozenset({"order.paid", "order.refunded"})


async def _raw_body(request: Request) -> bytes:
    return await request.body()


@router.post("/payments/polar/webhook")
def polar_webhook(
    request: Request,
    body: bytes = Depends(_raw_body),
    db: Session = Depends(get_db),
):
    secret = get_settings().polar_webhook_secret.strip()
    if not secret:
        logger.error("Polar webhook received but POLAR_WEBHOOK_SECRET is not set")
        raise HTTPException(503, "Webhook is not configured")

    try:
        event = validate_event(body, dict(request.headers), secret, _EVENTS, dict)
    except PolarWebhookVerificationError:
        raise HTTPException(403, "Invalid signature")
    except PolarWebhookUnknownTypeError:
        return {"received": True, "result": "ignored"}
    except PolarWebhookError:
        raise HTTPException(400, "Invalid payload")

    data = event.get("data")
    if not isinstance(data, dict):
        raise HTTPException(400, "Invalid payload")

    checkout_id = data.get("checkout_id")
    payment = None
    if isinstance(checkout_id, str) and checkout_id:
        payment = db.query(Payment).filter(
            Payment.polar_checkout_id == checkout_id, Payment.provider == "polar").first()
    if not payment:
        logger.error("Polar %s for an unknown checkout; check it in Polar", event["type"])
        return {"received": True, "result": "unknown checkout"}

    # Lock the order so simultaneous deliveries run one at a time (PostgreSQL),
    # then re-read the payment in case the other delivery just changed it.
    order = (db.query(Order).filter(Order.id == payment.order_id)
             .with_for_update().populate_existing().one())
    db.refresh(payment)

    if event["type"] == "order.paid":
        return _apply_paid(db, order, payment, data)
    return _apply_refund(db, order, payment, data)


def _mismatch(order: Order, payment: Payment, data: dict) -> str | None:
    if data.get("status") != "paid" or data.get("paid") is not True:
        return "not paid"
    metadata = data.get("metadata")
    if not isinstance(metadata, dict) or metadata.get("order_id") != order.uuid:
        return "order id"
    if str(data.get("currency", "")).upper() != payment.currency.upper():
        return "currency"
    if payment.amount != order.amount:
        return "amount"
    expected = price_in_minor_units(payment.amount, payment.currency)
    # subtotal matches when tax is added on top, total when it is included.
    if data.get("discount_amount") != 0 or expected not in (
            data.get("subtotal_amount"), data.get("total_amount")):
        return "amount"
    return None


def _apply_paid(db: Session, order: Order, payment: Payment, data: dict):
    if payment.status == PaymentStatus.refunded.value:
        return {"received": True, "result": "already refunded"}
    if payment.status == PaymentStatus.successful.value:
        return {"received": True, "result": "already processed"}

    problem = _mismatch(order, payment, data)
    if problem:
        # Acknowledged on purpose: a retry cannot fix it, a person has to.
        logger.error("Polar payment needs review (%s mismatch): order %s, Polar order %s",
                     problem, order.uuid, data.get("id"))
        return {"received": True, "result": "needs review"}

    payment.status = PaymentStatus.successful.value
    payment.provider_transaction_id = str(data.get("id"))

    if order.status == OrderStatus.paid.value:
        db.commit()
        logger.error("Order %s was paid twice; refund Polar order %s", order.uuid, data.get("id"))
        return {"received": True, "result": "duplicate payment"}
    if order.status in (OrderStatus.cancelled.value, OrderStatus.refunded.value):
        db.commit()
        logger.error(
            "Late Polar payment for closed order %s needs review; refund Polar order %s",
            order.uuid,
            data.get("id"),
        )
        return {"received": True, "result": "late payment requires review"}

    order.status = OrderStatus.paid.value
    db.query(Document).filter(Document.id == order.document_id).update(
        {Document.purchase_count: Document.purchase_count + 1})
    access = ensure_order_access(db, order)  # commits all of the above together
    db.commit()

    try:
        url = f"{get_settings().frontend_url.rstrip('/')}/access/{access.access_token}"
        send_purchase_receipt(order.customer_email, order.document.title,
                              float(order.amount), order.currency, url)
    except Exception as exc:
        logger.error("Receipt for order %s failed: %s", order.uuid, type(exc).__name__)
    return {"received": True, "result": "paid"}


def _apply_refund(db: Session, order: Order, payment: Payment, data: dict):
    if data.get("status") != "refunded":
        logger.warning("Partial refund on order %s; access left in place", order.uuid)
        return {"received": True, "result": "partial refund"}

    payment.status = PaymentStatus.refunded.value
    payment.provider_transaction_id = str(data.get("id"))
    # autoflush is off, so exclude this payment explicitly.
    still_paid = db.query(Payment.id).filter(
        Payment.order_id == order.id, Payment.id != payment.id,
        Payment.status == PaymentStatus.successful.value).first()
    if not still_paid:
        order.status = OrderStatus.refunded.value
        db.query(DocumentAccess).filter(DocumentAccess.order_id == order.id).update(
            {DocumentAccess.expires_at: datetime.utcnow()})
    db.commit()
    return {"received": True, "result": "refunded"}
