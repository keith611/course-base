from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_admin
from app.database import get_db
from app.models import Admin, Category, Document, DocumentStatus, Order, OrderStatus, Payment, University
from app.schemas.analytics import AnalyticsResponse, AnalyticsSummary, TimeSeriesPoint, TopItem

router = APIRouter(prefix="/api/admin/analytics", tags=["admin-analytics"])


@router.get("", response_model=AnalyticsResponse)
def get_analytics(admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    now = datetime.utcnow()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = today_start - timedelta(days=today_start.weekday())
    month_start = today_start.replace(day=1)

    def revenue_since(since: datetime) -> float:
        total = db.query(func.coalesce(func.sum(Order.amount), 0)).filter(
            Order.status == OrderStatus.paid.value, Order.created_at >= since
        ).scalar()
        return float(total or 0)

    total_documents = db.query(func.count(Document.id)).scalar() or 0
    published_documents = db.query(func.count(Document.id)).filter(Document.status == DocumentStatus.published).scalar() or 0
    total_purchases = db.query(func.count(Order.id)).filter(Order.status == OrderStatus.paid.value).scalar() or 0
    total_revenue = revenue_since(datetime.min)
    pending_payments = db.query(func.count(Order.id)).filter(
        Order.status.in_([OrderStatus.pending.value, OrderStatus.processing.value])
    ).scalar() or 0

    summary = AnalyticsSummary(
        totalDocuments=total_documents, publishedDocuments=published_documents,
        totalPurchases=total_purchases, totalRevenue=total_revenue,
        todayRevenue=revenue_since(today_start), weekRevenue=revenue_since(week_start),
        monthRevenue=revenue_since(month_start), pendingPayments=pending_payments,
    )

    # Revenue/sales over the last 14 days.
    revenue_over_time: list[TimeSeriesPoint] = []
    sales_over_time: list[TimeSeriesPoint] = []
    for i in range(13, -1, -1):
        day_start = today_start - timedelta(days=i)
        day_end = day_start + timedelta(days=1)
        day_revenue = db.query(func.coalesce(func.sum(Order.amount), 0)).filter(
            Order.status == OrderStatus.paid.value, Order.created_at >= day_start, Order.created_at < day_end,
        ).scalar()
        day_sales = db.query(func.count(Order.id)).filter(
            Order.status == OrderStatus.paid.value, Order.created_at >= day_start, Order.created_at < day_end,
        ).scalar()
        label = day_start.strftime("%Y-%m-%d")
        revenue_over_time.append(TimeSeriesPoint(date=label, value=float(day_revenue or 0)))
        sales_over_time.append(TimeSeriesPoint(date=label, value=float(day_sales or 0)))

    top_documents = [
        TopItem(label=title, count=count) for title, count in
        db.query(Document.title, Document.purchase_count).order_by(Document.purchase_count.desc()).limit(5).all()
    ]
    top_categories = [
        TopItem(label=name, count=int(purchases or 0)) for name, purchases in
        db.query(Category.name, func.sum(Document.purchase_count))
        .join(Document, Document.category_id == Category.id)
        .group_by(Category.name).order_by(func.sum(Document.purchase_count).desc()).limit(5).all()
    ]
    top_universities = [
        TopItem(label=name, count=int(purchases or 0)) for name, purchases in
        db.query(University.name, func.sum(Document.purchase_count))
        .join(Document, Document.university_id == University.id)
        .group_by(University.name).order_by(func.sum(Document.purchase_count).desc()).limit(5).all()
    ]

    return AnalyticsResponse(
        summary=summary, revenueOverTime=revenue_over_time, salesOverTime=sales_over_time,
        topDocuments=top_documents, topCategories=top_categories, topUniversities=top_universities,
    )
