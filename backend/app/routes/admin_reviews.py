from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.auth.dependencies import get_current_admin
from app.database import get_db
from app.models import Admin, Customer, Document, DocumentReview
from app.schemas.review import ReviewAdminListOut, ReviewAdminOut, ReviewCommentUpdate

router = APIRouter(prefix="/api/admin/reviews", tags=["admin-reviews"])


@router.get("", response_model=ReviewAdminListOut)
def list_reviews(
    q: str | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(25, ge=1, le=100),
    admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = db.query(DocumentReview).options(
        joinedload(DocumentReview.document),
        joinedload(DocumentReview.customer),
    )
    if q:
        like = f"%{q}%"
        query = query.join(Document).join(Customer).filter(
            or_(
                Document.title.ilike(like),
                DocumentReview.comment.ilike(like),
                Customer.email.ilike(like),
            )
        )
    total = query.count()
    reviews = query.order_by(DocumentReview.updated_at.desc()).offset(
        (page - 1) * pageSize
    ).limit(pageSize).all()
    return ReviewAdminListOut(
        results=[ReviewAdminOut.from_model(review) for review in reviews],
        total=total,
    )


@router.put("/{review_uuid}", response_model=ReviewAdminOut)
def edit_review_comment(
    review_uuid: str,
    payload: ReviewCommentUpdate,
    admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    review = db.query(DocumentReview).options(
        joinedload(DocumentReview.document),
        joinedload(DocumentReview.customer),
    ).filter(DocumentReview.uuid == review_uuid).first()
    if not review:
        raise HTTPException(404, "Review not found")

    review.comment = payload.comment
    review.admin_edited = True
    review.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(review)
    return ReviewAdminOut.from_model(review)
