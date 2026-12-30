from typing import Literal

from pydantic import BaseModel, EmailStr

from app.schemas.document import DocumentOut


class OrderCreate(BaseModel):
    documentId: str  # document uuid


class OrderOut(BaseModel):
    id: str
    documentId: str
    documentTitle: str
    customerEmail: str
    amount: float
    currency: str
    status: str
    createdAt: str

    @classmethod
    def from_model(cls, m):
        return cls(
            id=m.uuid, documentId=m.document.uuid, documentTitle=m.document.title,
            customerEmail=m.customer_email, amount=float(m.amount), currency=m.currency,
            status=m.status, createdAt=m.created_at.isoformat(),
        )


class PaymentCreateRequest(BaseModel):
    orderId: str  # order uuid
    provider: Literal["card"]


class PolarCheckoutRequest(BaseModel):
    orderId: str


class PolarCheckoutResponse(BaseModel):
    checkoutUrl: str


class PaymentCreateResponse(BaseModel):
    orderId: str
    status: str
    providerRef: str | None = None
    approvalUrl: str | None = None
    clientSecret: str | None = None


class OrderStatusResponse(BaseModel):
    orderId: str
    status: str


class AccessGrantResponse(BaseModel):
    accessToken: str


class AccessOut(BaseModel):
    document: DocumentOut
    expiresAt: str
    downloadLimit: int
    downloadCount: int


class RecoveryRequest(BaseModel):
    email: EmailStr


class RecoveryResponse(BaseModel):
    message: str


AccessOut.model_rebuild()
