from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_customer
from app.auth.jwt import decode_access_token
from app.database import get_db
from app.models import Customer, Document, DocumentReview, DocumentStatus
from app.schemas.review import ReviewCreate, ReviewCreateResponse, ReviewListOut, ReviewOut

router = APIRouter(prefix="/api", tags=["reviews"])
optional_bearer = HTTPBearer(auto_error=False)


def _published_document(document_uuid: str, db: Session) -> Document:
    document = db.query(Document).filter(
        Document.uuid == document_uuid,
        Document.status == DocumentStatus.published,
    ).first()
    if not document:
        raise HTTPException(404, "Document not found")
    return document


@router.get("/documents/{document_uuid}/reviews", response_model=ReviewListOut)
def list_document_reviews(
    document_uuid: str,
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    credentials: HTTPAuthorizationCredentials | None = Depends(
        optional_bearer),
    db: Session = Depends(get_db),
):
    document = _published_document(document_uuid, db)
    reviews_query = db.query(DocumentReview).filter(
        DocumentReview.document_id == document.id
    ).order_by(DocumentReview.updated_at.desc())
    reviews = reviews_query.offset((page - 1) * pageSize).limit(pageSize).all()

    customer = None
    if credentials:
        payload = decode_access_token(
            credentials.credentials, expected_type="customer_access")
        if payload:
            customer = db.query(Customer).filter(
                Customer.uuid == payload.get(
                    "sub"), Customer.is_active.is_(True)
            ).first()

    my_review = None
    if customer:
        my_review = db.query(DocumentReview).filter(
            DocumentReview.document_id == document.id,
            DocumentReview.customer_id == customer.id,
        ).first()

    return ReviewListOut(
        averageRating=float(
            document.rating_average) if document.review_count else None,
        reviewCount=document.review_count,
        reviews=[ReviewOut.from_model(review) for review in reviews],
        myReview=ReviewOut.from_model(my_review) if my_review else None,
    )


@router.post(
    "/documents/{document_uuid}/reviews",
    response_model=ReviewCreateResponse,
)
def submit_document_review(
    document_uuid: str,
    payload: ReviewCreate,
    customer: Customer = Depends(get_current_customer),
    db: Session = Depends(get_db),
):
    document = _published_document(document_uuid, db)
    review = db.query(DocumentReview).filter(
        DocumentReview.document_id == document.id,
        DocumentReview.customer_id == customer.id,
    ).first()

    if review:
        review.rating = payload.rating
        review.comment = payload.comment
        review.admin_edited = False
        review.updated_at = datetime.utcnow()
    else:
        review = DocumentReview(
            document_id=document.id,
            customer_id=customer.id,
            rating=payload.rating,
            comment=payload.comment,
        )
        db.add(review)

    db.flush()
    rating_average, review_count = db.query(
        func.avg(DocumentReview.rating), func.count(DocumentReview.id)
    ).filter(DocumentReview.document_id == document.id).one()
    document.rating_average = rating_average or 0
    document.review_count = review_count
    db.commit()
    db.refresh(review)
    db.refresh(document)

    return ReviewCreateResponse(
        review=ReviewOut.from_model(review),
        averageRating=float(document.rating_average),
        reviewCount=document.review_count,
    )
