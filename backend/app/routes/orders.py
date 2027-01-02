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
        Document.uuid == payload.documentId,
        Document.status == "published",
    ).first()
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
    order.document = doc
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
    from app.routes.payments import reconcile_order_status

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
    order = _get_order_or_404(order_uuid, db)
    _require_order_owner(order, customer)
    if order.status != OrderStatus.paid.value:
        raise HTTPException(402, "Payment has not been confirmed for this order yet")

    access = ensure_order_access(db, order)
    return AccessGrantResponse(accessToken=access.access_token)


def ensure_order_access(db: Session, order: Order) -> DocumentAccess:
    # Serialize access-token creation/renewal per order. This keeps concurrent
    # recovery and checkout-return requests from minting multiple download
    # allowances for the same purchase.
    order = (
        db.query(Order)
        .filter(Order.id == order.id)
        .with_for_update()
        .populate_existing()
        .one()
    )
    if order.status != OrderStatus.paid.value:
        raise ValueError("Order must be paid")
    existing = db.query(DocumentAccess).filter(
        DocumentAccess.order_id == order.id).first()
    if existing:
        if existing.expires_at < datetime.utcnow():
            existing.expires_at = datetime.utcnow() + timedelta(
                hours=settings.access_token_expiry_hours)
            db.commit()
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
    email = str(payload.email).strip().lower()
    # Lock a stable paid-order row so simultaneous requests for the same
    # address serialize around the per-address request counter on PostgreSQL.
    has_orders = db.query(Order).filter(
        Order.customer_email == email, Order.status == OrderStatus.paid.value
    ).with_for_update().first()

    # Per-address throttling prevents the recovery endpoint being used to
    # repeatedly email the same customer. Keep the response identical so the
    # endpoint does not reveal whether an address has paid orders.
    now = datetime.utcnow()
    recent_requests = db.query(RecoveryToken).filter(
        RecoveryToken.email == email,
        RecoveryToken.created_at >= now - timedelta(hours=1),
    ).count()

    if has_orders and recent_requests < 3:
        token = generate_secure_token()
        db.add(RecoveryToken(
            email=email, token=token,
            expires_at=now + timedelta(minutes=settings.recovery_token_expiry_minutes),
        ))
        db.commit()
        recovery_url = f"{settings.frontend_url.rstrip('/')}/recover/{token}"
        send_recovery_link(email, recovery_url)

    return RecoveryResponse(message="If that email has purchases, a recovery link has been sent.")


@router.post("/orders/recover/{token}", response_model=list[AccessGrantResponse])
def redeem_recovery_token(token: str, db: Session = Depends(get_db)):
    """Redeem only after an explicit user action (POST); GET requests never consume tokens."""
    now = datetime.utcnow()
    claimed = db.query(RecoveryToken).filter(
        RecoveryToken.token == token,
        RecoveryToken.used_at.is_(None),
        RecoveryToken.expires_at > now,
    ).update({RecoveryToken.used_at: now}, synchronize_session=False)
    if claimed != 1:
        db.rollback()
        raise HTTPException(410, "Recovery link is invalid, expired, or already used")

    record = db.query(RecoveryToken).filter(
        RecoveryToken.token == token).first()
    orders = db.query(Order).filter(
        Order.customer_email == record.email,
        Order.status == OrderStatus.paid.value,
    ).all()

    tokens = [
        AccessGrantResponse(accessToken=ensure_order_access(db, order).access_token)
        for order in orders
    ]
    db.commit()
    return tokens
