import json
import logging
import uuid
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_customer
from app.config import get_settings
from app.database import get_db
from app.models import Customer, Order, OrderStatus, Payment, PaymentStatus
from app.schemas.order import (
    PaymentCreateRequest,
    PaymentCreateResponse,
    PolarCheckoutRequest,
    PolarCheckoutResponse,
)
from app.services.email import send_payment_failed, send_purchase_receipt
from app.services.payments import get_provider
from app.services.polar_checkout import create_checkout_session, create_polar_client
from app.services.polar_checkout_data import price_in_minor_units

router = APIRouter(prefix="/api", tags=["payments"])
logger = logging.getLogger("coursebase.payments")


def _get_order_or_404(order_uuid: str, db: Session) -> Order:
    order = db.query(Order).filter(Order.uuid == order_uuid).first()
    if not order:
        raise HTTPException(404, "Order not found")
    return order


@router.post("/payments/create", response_model=PaymentCreateResponse)
def create_payment(
    payload: PaymentCreateRequest,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    order = _get_order_or_404(payload.orderId, db)
    if order.customer_id != customer.id:
        raise HTTPException(404, "Order not found")
    if order.status == OrderStatus.paid.value:
        raise HTTPException(409, "This order has already been paid")

    provider = get_provider(payload.provider)

    payment = Payment(
        order_id=order.id,
        provider=provider.name,
        idempotency_key=f"{order.uuid}:{uuid.uuid4().hex[:12]}",
        amount=order.amount,
        currency=order.currency,
        status=PaymentStatus.pending.value,
    )
    db.add(payment)
    order.status = OrderStatus.processing.value
    db.commit()

    try:
        result = provider.initiate(
            order=order, amount=float(order.amount), currency=order.currency,
            meta={},
        )
    except Exception as exc:
        logger.error("Payment provider initiation failed: %s", type(exc).__name__)
        payment.status = PaymentStatus.failed.value
        order.status = OrderStatus.failed.value
        db.commit()
        raise HTTPException(502, "Could not start payment") from exc

    payment.status = result.status
    payment.provider_transaction_id = result.provider_transaction_id
    payment.raw_reference = result.raw
    db.commit()

    extra = result.extra or {}
    return PaymentCreateResponse(
        orderId=order.uuid, status=result.status, providerRef=result.provider_transaction_id,
        approvalUrl=extra.get("approvalUrl"), clientSecret=extra.get("clientSecret"),
    )


def _describe_polar_error(exc: Exception, token: str) -> str:
    """Summarise an SDK failure for the logs without echoing request data."""
    summary = type(exc).__name__
    status = getattr(exc, "status_code", None)
    if status is None:
        return summary
    summary += f" status={status}"
    try:
        body = json.loads(exc.error)
    except (AttributeError, TypeError, ValueError):
        return summary
    if not isinstance(body, dict):
        return summary
    # Free text only for auth refusals: other errors can repeat what we sent.
    keys = ("error", "error_description", "detail") if status in (401, 403) else ("error",)
    for key in keys:
        value = body.get(key)
        if isinstance(value, str):
            summary += f" {key}={value.replace(token, '[redacted]')[:200]!r}"
    return summary


@router.post("/payments/polar/checkout", response_model=PolarCheckoutResponse)
def create_polar_checkout(
    payload: PolarCheckoutRequest,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    """Start a Polar hosted checkout. This never marks the order paid or
    grants access; that needs server-side verification of the payment.
    """
    # Serialize checkout creation for this order. The row lock prevents
    # concurrent clicks/retries from creating multiple chargeable sessions.
    order = db.query(Order).filter(
        Order.uuid == payload.orderId
    ).with_for_update().first()
    if not order or order.customer_id != customer.id:
        raise HTTPException(404, "Order not found")
    if order.status not in (OrderStatus.pending.value, OrderStatus.processing.value,
                            OrderStatus.failed.value):
        raise HTTPException(409, "This order can no longer be paid")

    active_payment = (
        db.query(Payment)
        .filter(
            Payment.order_id == order.id,
            Payment.provider == "polar",
            Payment.status.in_((PaymentStatus.pending.value, PaymentStatus.processing.value)),
        )
        .order_by(Payment.created_at.desc())
        .first()
    )
    if active_payment:
        if active_payment.polar_checkout_url:
            return PolarCheckoutResponse(checkoutUrl=active_payment.polar_checkout_url)
        if active_payment.created_at > datetime.utcnow() - timedelta(minutes=5):
            raise HTTPException(409, "Checkout is already being prepared; please retry shortly")
        active_payment.status = PaymentStatus.failed.value
        db.commit()

    settings = get_settings()
    frontend = settings.frontend_base_url.strip().rstrip("/")
    token = settings.polar_access_token.strip()
    product_id = settings.polar_product_id.strip()
    if not (token and product_id and frontend):
        logger.error("Polar checkout is missing required configuration")
        raise HTTPException(503, "Online checkout is not configured")

    try:
        price_in_minor_units(order.amount, order.currency)
    except ValueError as exc:
        raise HTTPException(
            400, "This order's price or currency is not supported by online checkout") from exc

    payment = Payment(
        order_id=order.id,
        provider="polar",
        idempotency_key=f"{order.uuid}:{uuid.uuid4().hex[:12]}",
        amount=order.amount,
        currency=order.currency,
        status=PaymentStatus.pending.value,
    )
    db.add(payment)
    db.commit()

    try:
        with create_polar_client(token, settings.polar_server) as client:
            session = create_checkout_session(
                client,
                product_id=product_id,
                order_id=order.uuid,
                document_id=order.document.uuid,
                customer_id=customer.uuid,
                customer_email=customer.email,
                amount=order.amount,
                currency=order.currency,
                success_url=f"{frontend}/checkout/return/{order.uuid}",
                return_url=f"{frontend}/checkout/{order.document.uuid}",
            )
    except Exception as exc:
        logger.error("Polar checkout creation failed: %s",
                     _describe_polar_error(exc, token))
        payment.status = PaymentStatus.failed.value
        db.commit()
        raise HTTPException(502, "Could not start checkout") from exc

    # provider_transaction_id stays empty: a checkout is not a payment.
    payment.polar_checkout_id = session.id
    payment.polar_checkout_url = session.url
    payment.status = PaymentStatus.processing.value
    order.status = OrderStatus.processing.value
    db.commit()

    return PolarCheckoutResponse(checkoutUrl=session.url)


def reconcile_order_status(db: Session, order: Order) -> str:
    """Re-derives an order's true status by checking its latest payment with
    the provider. This is the only path that can mark an order 'paid' — the
    frontend reporting success never does. Providers that only confirm via
    webhook (e.g. M-Pesa) leave the order as-is until the webhook lands.
    """
    if order.status in (OrderStatus.paid.value, OrderStatus.failed.value,
                        OrderStatus.cancelled.value, OrderStatus.refunded.value):
        return order.status

    payment = (
        db.query(Payment).filter(Payment.order_id == order.id)
        .order_by(Payment.created_at.desc()).first()
    )
    if not payment:
        return order.status

    # Only the signed Polar webhook settles these. Returning here also stops
    # get_provider() from handing a Polar payment to the dev-mode mock.
    if payment.provider == "polar":
        return order.status

    provider = get_provider(payment.provider)
    try:
        result = provider.check_status(
            provider_transaction_id=payment.provider_transaction_id)
    except NotImplementedError:
        return order.status  # webhook-driven provider — nothing to poll

    if result.status == payment.status:
        return order.status

    # Provider polling happens outside the lock. Re-lock and refresh before
    # applying the result so a webhook or another poll cannot settle twice.
    order = (
        db.query(Order)
        .filter(Order.id == order.id)
        .with_for_update()
        .populate_existing()
        .one()
    )
    payment = (
        db.query(Payment)
        .filter(Payment.id == payment.id)
        .with_for_update()
        .populate_existing()
        .one()
    )
    if order.status in (
        OrderStatus.paid.value,
        OrderStatus.failed.value,
        OrderStatus.cancelled.value,
        OrderStatus.refunded.value,
    ) or result.status == payment.status:
        return order.status

    payment.status = result.status
    if result.status == "successful":
        order.status = OrderStatus.paid.value
        order.document.purchase_count += 1
        from app.routes.orders import ensure_order_access
        from app.config import get_settings
        access = ensure_order_access(db, order)
        db.commit()
        access_url = f"{get_settings().frontend_url.rstrip('/')}/access/{access.access_token}"
        send_purchase_receipt(order.customer_email, order.document.title, float(
            order.amount), order.currency, access_url)
    elif result.status == "failed":
        order.status = OrderStatus.failed.value
        db.commit()
        send_payment_failed(order.customer_email, order.document.title)
    else:
        db.commit()

    return order.status


@router.post("/payments/webhook/{provider_name}")
async def payment_webhook(provider_name: str, request: Request, db: Session = Depends(get_db)):
    """Provider callback endpoint. Verifies the payload before trusting it
    (see each provider's verify_webhook), then applies the same idempotent
    status transition reconcile_order_status uses — a duplicate/replayed
    callback for an already-resolved payment is a no-op.
    """
    provider = get_provider(provider_name)
    body = await request.body()

    try:
        event = provider.verify_webhook(
            payload=body, headers=dict(request.headers))
    except NotImplementedError as exc:
        raise HTTPException(501, str(exc)) from exc
    except Exception as exc:
        logger.warning("Rejected provider webhook (%s)", type(exc).__name__)
        raise HTTPException(400, "Invalid webhook payload") from exc

    allowed_statuses = {
        PaymentStatus.pending.value,
        PaymentStatus.processing.value,
        PaymentStatus.successful.value,
        PaymentStatus.failed.value,
        PaymentStatus.cancelled.value,
        PaymentStatus.refunded.value,
    }
    if (
        not isinstance(event, dict)
        or not isinstance(event.get("provider_transaction_id"), str)
        or not event.get("provider_transaction_id")
        or event.get("status") not in allowed_statuses
    ):
        raise HTTPException(400, "Invalid webhook payload")

    payment = db.query(Payment).filter(
        Payment.provider_transaction_id == event["provider_transaction_id"],
        Payment.provider == provider_name,
    ).first()
    if not payment:
        # Unknown transaction — acknowledge without error so the provider
        # doesn't retry forever, but do nothing.
        return {"received": True}

    # Serialize state transitions for the order and re-read payment status
    # after acquiring the lock so concurrent/replayed webhooks remain idempotent.
    order = (
        db.query(Order)
        .filter(Order.id == payment.order_id)
        .with_for_update()
        .populate_existing()
        .first()
    )
    if not order:
        return {"received": True}
    db.refresh(payment)

    if payment.status == PaymentStatus.refunded.value:
        return {"received": True, "note": "already refunded"}
    if (payment.status in (PaymentStatus.successful.value, PaymentStatus.failed.value)
            and event["status"] != PaymentStatus.refunded.value):
        return {"received": True, "note": "already processed"}

    payment.status = event["status"]

    if event["status"] == "successful":
        if order.status in (
            OrderStatus.paid.value,
            OrderStatus.cancelled.value,
            OrderStatus.refunded.value,
        ):
            db.commit()
            logger.error(
                "Provider payment for terminal order %s needs review; provider=%s",
                order.uuid,
                provider_name,
            )
            return {"received": True, "note": "duplicate or late payment requires review"}
        order.status = OrderStatus.paid.value
        order.document.purchase_count += 1
        from app.routes.orders import ensure_order_access
        from app.config import get_settings
        access = ensure_order_access(db, order)
        db.commit()
        access_url = f"{get_settings().frontend_url.rstrip('/')}/access/{access.access_token}"
        send_purchase_receipt(order.customer_email, order.document.title, float(
            order.amount), order.currency, access_url)
    elif event["status"] == "failed":
        order.status = OrderStatus.failed.value
        db.commit()
        send_payment_failed(order.customer_email, order.document.title)
    elif event["status"] == "refunded":
        payment.status = PaymentStatus.refunded.value
        still_paid = db.query(Payment.id).filter(
            Payment.order_id == order.id,
            Payment.id != payment.id,
            Payment.status == PaymentStatus.successful.value,
        ).first()
        if not still_paid:
            order.status = OrderStatus.refunded.value
            from app.models import DocumentAccess
            from datetime import datetime
            db.query(DocumentAccess).filter(
                DocumentAccess.order_id == order.id
            ).update({DocumentAccess.expires_at: datetime.utcnow()})
        db.commit()
    else:
        db.commit()

    return {"received": True}
