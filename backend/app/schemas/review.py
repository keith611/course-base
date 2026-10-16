from pydantic import BaseModel, Field, field_validator


class ReviewCreate(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=1, max_length=2000)

    @field_validator("comment")
    @classmethod
    def trim_comment(cls, comment: str) -> str:
        comment = comment.strip()
        if not comment:
            raise ValueError("Write a comment before submitting")
        return comment


class ReviewOut(BaseModel):
    id: str
    rating: int
    comment: str
    createdAt: str
    updatedAt: str
    adminEdited: bool

    @classmethod
    def from_model(cls, review):
        return cls(
            id=review.uuid,
            rating=review.rating,
            comment=review.comment,
            createdAt=review.created_at.isoformat(),
            updatedAt=review.updated_at.isoformat(),
            adminEdited=review.admin_edited,
        )


class ReviewListOut(BaseModel):
    averageRating: float | None
    reviewCount: int
    reviews: list[ReviewOut]
    myReview: ReviewOut | None = None


class ReviewCreateResponse(BaseModel):
    review: ReviewOut
    averageRating: float
    reviewCount: int


class ReviewAdminOut(ReviewOut):
    documentId: str
    documentTitle: str
    customerEmail: str

    @classmethod
    def from_model(cls, review):
        return cls(
            **ReviewOut.from_model(review).model_dump(),
            documentId=review.document.uuid,
            documentTitle=review.document.title,
            customerEmail=review.customer.email,
        )


class ReviewAdminListOut(BaseModel):
    results: list[ReviewAdminOut]
    total: int


class ReviewCommentUpdate(BaseModel):
    comment: str = Field(min_length=1, max_length=2000)

    @field_validator("comment")
    @classmethod
    def trim_comment(cls, comment: str) -> str:
        comment = comment.strip()
        if not comment:
            raise ValueError("Comment cannot be empty")
        return comment
