from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.auth.dependencies import get_current_customer
from app.config import get_settings
from app.database import get_db
from app.models import Customer, Document, DocumentAccess, Order, OrderStatus, Payment, PaymentStatus, RecoveryToken
from app.schemas.order import (
    AccessGrantResponse,
    OrderCreate,
    OrderOut,
    OrderStatusResponse,
    RecoveryRequest,
    RecoveryResponse,
)
from app.services.email import send_recovery_link
from app.utils.tokens import generate_secure_token

router = APIRouter(prefix="/api", tags=["orders"])
settings = get_settings()


@router.post("/orders", response_model=OrderOut)
def create_order(
    payload: OrderCreate,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    doc = db.query(Document).filter(
        Document.uuid == payload.documentId).first()
    if not doc:
        raise HTTPException(404, "Document not found")

    order = Order(
        customer_email=customer.email,
        customer_id=customer.id,
        document_id=doc.id,
        amount=doc.price,
        currency=doc.currency,
        status=OrderStatus.pending.value,
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    order.document = doc  # avoid extra query for the response
    return OrderOut.from_model(order)


def _get_order_or_404(order_uuid: str, db: Session) -> Order:
    order = (
        db.query(Order).options(joinedload(Order.document))
        .filter(Order.uuid == order_uuid).first()
    )
    if not order:
        raise HTTPException(404, "Order not found")
    return order


def _require_order_owner(order: Order, customer: Customer) -> None:
    if order.customer_id != customer.id:
        raise HTTPException(404, "Order not found")


@router.get("/orders/{order_uuid}", response_model=OrderOut)
def get_order(
    order_uuid: str,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    order = _get_order_or_404(order_uuid, db)
    _require_order_owner(order, customer)
    return OrderOut.from_model(order)


@router.post("/orders/{order_uuid}/status", response_model=OrderStatusResponse)
def get_order_status(
    order_uuid: str,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    """Polled by the frontend after initiating payment. Always re-derives
    status from the order/payment records (and, where the provider supports
    polling, from the provider itself) — never trusts anything the client
    sends about whether payment succeeded.
    """
    from app.routes.payments import reconcile_order_status  # local import avoids a circular import at module load

    order = _get_order_or_404(order_uuid, db)
    _require_order_owner(order, customer)
    status = reconcile_order_status(db, order)
    return OrderStatusResponse(orderId=order.uuid, status=status)


@router.get("/orders/{order_uuid}/access", response_model=AccessGrantResponse)
def get_order_access(
    order_uuid: str,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    """Issues (or returns the existing) secure access token for a paid order.
    Only callable once the order's status is 'paid' — set exclusively by
    verified payment confirmation (see routes/payments.py), never by this
    endpoint itself.
    """
    order = _get_order_or_404(order_uuid, db)
    _require_order_owner(order, customer)
    if order.status != OrderStatus.paid.value:
        raise HTTPException(
            402, "Payment has not been confirmed for this order yet")

    access = ensure_order_access(db, order)
    return AccessGrantResponse(accessToken=access.access_token)


def ensure_order_access(db: Session, order: Order) -> DocumentAccess:
    """Return the access record for a confirmed order."""
    if order.status != OrderStatus.paid.value:
        raise ValueError("Order must be paid")
    existing = db.query(DocumentAccess).filter(
        DocumentAccess.order_id == order.id).first()
    if existing:
        return existing

    access = DocumentAccess(
        order_id=order.id,
        document_id=order.document_id,
        customer_email=order.customer_email,
        access_token=generate_secure_token(),
        expires_at=datetime.utcnow() + timedelta(hours=settings.access_token_expiry_hours),
        download_limit=settings.access_token_download_limit,
    )
    db.add(access)
    db.commit()
    db.refresh(access)
    return access


@router.post("/orders/recover", response_model=RecoveryResponse)
def recover_purchases(payload: RecoveryRequest, db: Session = Depends(get_db)):
    """Always returns the same success message regardless of whether the
    email has any purchases, so this endpoint can't be used to test which
    emails have bought something. Only mints and emails a token when
    matching orders actually exist.
    """
    has_orders = db.query(Order).filter(
        Order.customer_email == payload.email, Order.status == OrderStatus.paid.value
    ).first()

    if has_orders:
        token = generate_secure_token()
        db.add(RecoveryToken(
            email=payload.email, token=token,
            expires_at=datetime.utcnow() + timedelta(minutes=settings.recovery_token_expiry_minutes),
        ))
        db.commit()
        recovery_url = f"{settings.frontend_url}/recover/{token}"
        send_recovery_link(payload.email, recovery_url)

    return RecoveryResponse(message="If that email has purchases, a recovery link has been sent.")


@router.get("/orders/recover/{token}", response_model=list[AccessGrantResponse])
def redeem_recovery_token(token: str, db: Session = Depends(get_db)):
    """Redeems a one-time recovery token (from the emailed link) and
    returns access tokens for every paid order tied to that email. The
    recovery token itself expires and can only be used once.
    """
    record = db.query(RecoveryToken).filter(
        RecoveryToken.token == token).first()
    if not record:
        raise HTTPException(
            404, "Recovery link is invalid or has already been used")
    if record.used_at is not None:
        raise HTTPException(410, "Recovery link has already been used")
    if record.expires_at < datetime.utcnow():
        raise HTTPException(410, "Recovery link has expired")

    record.used_at = datetime.utcnow()

    orders = db.query(Order).filter(
        Order.customer_email == record.email, Order.status == OrderStatus.paid.value
    ).all()

    tokens: list[AccessGrantResponse] = []
    for order in orders:
        access = db.query(DocumentAccess).filter(
            DocumentAccess.order_id == order.id).first()
        if not access:
            access = DocumentAccess(
                order_id=order.id, document_id=order.document_id, customer_email=order.customer_email,
                access_token=generate_secure_token(),
                expires_at=datetime.utcnow() + timedelta(hours=settings.access_token_expiry_hours),
                download_limit=settings.access_token_download_limit,
            )
            db.add(access)
        tokens.append(AccessGrantResponse(accessToken=access.access_token))

    db.commit()
    return tokens
