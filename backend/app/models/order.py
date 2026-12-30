import enum
import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class OrderStatus(str, enum.Enum):
    pending = "pending"
    processing = "processing"
    paid = "paid"
    failed = "failed"
    cancelled = "cancelled"
    refunded = "refunded"


class PaymentStatus(str, enum.Enum):
    pending = "pending"
    processing = "processing"
    successful = "successful"
    failed = "failed"
    cancelled = "cancelled"
    refunded = "refunded"


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    uuid: Mapped[str] = mapped_column(
        String(36), unique=True, index=True, default=lambda: str(uuid.uuid4()))

    customer_email: Mapped[str] = mapped_column(
        String(255), index=True, nullable=False)
    customer_id: Mapped[int] = mapped_column(
        ForeignKey("customers.id", ondelete="SET NULL"), nullable=True)
    document_id: Mapped[int] = mapped_column(ForeignKey(
        "documents.id", ondelete="RESTRICT"), nullable=False)

    amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="USD")

    status: Mapped[str] = mapped_column(
        String(20), default=OrderStatus.pending.value, index=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    document: Mapped["Document"] = relationship()
    payments: Mapped[list["Payment"]] = relationship(back_populates="order")


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey(
        "orders.id", ondelete="CASCADE"), nullable=False)

    provider: Mapped[str] = mapped_column(
        String(30), nullable=False)  # mock | mpesa | paypal | card
    # Idempotency key: unique per attempt so retried/duplicate webhooks can't
    # double-process the same payment.
    idempotency_key: Mapped[str] = mapped_column(
        String(80), unique=True, nullable=False)
    provider_transaction_id: Mapped[str] = mapped_column(
        String(255), nullable=True, index=True)
    polar_checkout_id: Mapped[str | None] = mapped_column(String(255), nullable=True, unique=True)
    polar_checkout_url: Mapped[str | None] = mapped_column(Text, nullable=True)

    amount: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    status: Mapped[str] = mapped_column(
        String(20), default=PaymentStatus.pending.value, index=True)

    raw_reference: Mapped[str] = mapped_column(
        Text, nullable=True)  # raw provider payload, for audit/debug

    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    order: Mapped["Order"] = relationship(back_populates="payments")


class DocumentAccess(Base):
    __tablename__ = "document_access"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey(
        "orders.id", ondelete="CASCADE"), nullable=False)
    document_id: Mapped[int] = mapped_column(ForeignKey(
        "documents.id", ondelete="RESTRICT"), nullable=False)
    customer_email: Mapped[str] = mapped_column(
        String(255), index=True, nullable=False)

    access_token: Mapped[str] = mapped_column(
        String(64), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    download_limit: Mapped[int] = mapped_column(Integer, default=5)
    download_count: Mapped[int] = mapped_column(Integer, default=0)

    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow)

    order: Mapped["Order"] = relationship()
    document: Mapped["Document"] = relationship()
    download_logs: Mapped[list["DownloadLog"]] = relationship(
        back_populates="document_access")


class DownloadLog(Base):
    __tablename__ = "download_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    document_access_id: Mapped[int] = mapped_column(ForeignKey(
        "document_access.id", ondelete="CASCADE"), nullable=False)
    downloaded_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow)
    ip_address: Mapped[str] = mapped_column(String(64), nullable=True)
    user_agent: Mapped[str] = mapped_column(String(500), nullable=True)

    document_access: Mapped["DocumentAccess"] = relationship(
        back_populates="download_logs")


class RecoveryToken(Base):
    """Short-lived token emailed to a customer to recover purchase access
    without exposing whether an email has purchases via the request itself.
    """
    __tablename__ = "recovery_tokens"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    token: Mapped[str] = mapped_column(
        String(64), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    used_at: Mapped[datetime] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow)
