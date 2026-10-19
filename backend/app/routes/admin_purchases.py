from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from app.auth.dependencies import get_current_admin
from app.database import get_db
from app.models import Admin, Document, Order, Payment, University
from app.schemas.analytics import AdminPurchaseListResponse, AdminPurchaseOut

router = APIRouter(prefix="/api/admin/purchases", tags=["admin-purchases"])


@router.get("", response_model=AdminPurchaseListResponse)
def list_purchases(
    status: str | None = None,
    universityId: int | None = None,
    categoryId: int | None = None,
    paymentMethod: str | None = None,
    dateFrom: str | None = None,
    dateTo: str | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(25, ge=1, le=100),
    admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Order)
        .options(joinedload(Order.document).joinedload(Document.university), joinedload(Order.payments))
        .join(Document, Order.document_id == Document.id)
    )

    if status:
        query = query.filter(Order.status == status)
    if universityId:
        query = query.filter(Document.university_id == universityId)
    if categoryId:
        query = query.filter(Document.category_id == categoryId)
    if dateFrom:
        query = query.filter(Order.created_at >= datetime.fromisoformat(dateFrom))
    if dateTo:
        query = query.filter(Order.created_at <= datetime.fromisoformat(dateTo))
    if paymentMethod:
        query = query.join(Payment, Payment.order_id == Order.id).filter(Payment.provider == paymentMethod)

    query = query.order_by(Order.created_at.desc())
    total = query.count()
    orders = query.offset((page - 1) * pageSize).limit(pageSize).all()

    results = []
    for o in orders:
        latest_payment = max(o.payments, key=lambda p: p.created_at) if o.payments else None
        results.append(AdminPurchaseOut(
            orderId=o.uuid, customerEmail=o.customer_email, documentTitle=o.document.title,
            universityName=o.document.university.name if o.document.university else "—",
            amount=float(o.amount), currency=o.currency,
            paymentMethod=latest_payment.provider if latest_payment else None,
            paymentStatus=latest_payment.status if latest_payment else "pending",
            orderStatus=o.status, createdAt=o.created_at.isoformat(),
        ))

    return AdminPurchaseListResponse(results=results, total=total)
