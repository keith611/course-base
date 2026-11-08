import enum
import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, JSON, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class DocumentStatus(str, enum.Enum):
    draft = "draft"
    published = "published"
    unpublished = "unpublished"
    archived = "archived"


class Country(Base):
    __tablename__ = "countries"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    code: Mapped[str] = mapped_column(String(8), unique=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow)

    universities: Mapped[list["University"]
                         ] = relationship(back_populates="country")


class University(Base):
    __tablename__ = "universities"

    id: Mapped[int] = mapped_column(primary_key=True)
    country_id: Mapped[int] = mapped_column(ForeignKey(
        "countries.id", ondelete="RESTRICT"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(
        String(255), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=True)
    logo_url: Mapped[str] = mapped_column(String(500), nullable=True)
    image_url: Mapped[str] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(
        String(20), default="active")  # active | disabled
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    country: Mapped["Country"] = relationship(back_populates="universities")
    documents: Mapped[list["Document"]] = relationship(
        back_populates="university")


class Category(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(
        String(120), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=True)
    image_url: Mapped[str] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="active")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow)

    documents: Mapped[list["Document"]] = relationship(
        back_populates="category")


class DocumentType(Base):
    __tablename__ = "document_types"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="active")

    documents: Mapped[list["Document"]] = relationship(
        back_populates="document_type")


class Course(Base):
    __tablename__ = "courses"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow)


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[int] = mapped_column(primary_key=True)
    uuid: Mapped[str] = mapped_column(
        String(36), unique=True, index=True, default=lambda: str(uuid.uuid4()))

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(
        String(300), unique=True, index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=True)
    keywords: Mapped[list[str]] = mapped_column(
        JSON, default=list, server_default="[]", nullable=False)

    university_id: Mapped[int | None] = mapped_column(ForeignKey(
        "universities.id", ondelete="RESTRICT"), nullable=True)
    category_id: Mapped[int] = mapped_column(ForeignKey(
        "categories.id", ondelete="RESTRICT"), nullable=False)
    document_type_id: Mapped[int | None] = mapped_column(ForeignKey(
        "document_types.id", ondelete="RESTRICT"), nullable=True)
    country_id: Mapped[int | None] = mapped_column(ForeignKey(
        "countries.id", ondelete="RESTRICT"), nullable=True)

    faculty: Mapped[str] = mapped_column(String(255), nullable=True)
    course: Mapped[str] = mapped_column(String(255), nullable=False)
    course_code: Mapped[str] = mapped_column(String(50), nullable=True)
    subject: Mapped[str] = mapped_column(String(255), nullable=True)
    year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    semester: Mapped[str] = mapped_column(String(50), nullable=True)

    price: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    rating_average: Mapped[float] = mapped_column(
        Numeric(3, 2), default=0, nullable=False)
    review_count: Mapped[int] = mapped_column(
        Integer, default=0, nullable=False)

    thumbnail_url: Mapped[str] = mapped_column(String(500), nullable=True)
    preview_url: Mapped[str] = mapped_column(String(500), nullable=True)
    preview_file_path: Mapped[str] = mapped_column(String(500), nullable=True)
    preview_page_paths: Mapped[list[str] | None] = mapped_column(JSON, nullable=True)
    # Private storage key/path — never served directly, only via signed URLs.
    private_file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=True)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=True)

    status: Mapped[DocumentStatus] = mapped_column(
        Enum(DocumentStatus, name="document_status"), default=DocumentStatus.draft, nullable=False
    )

    purchase_count: Mapped[int] = mapped_column(Integer, default=0)
    download_count: Mapped[int] = mapped_column(Integer, default=0)

    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    university: Mapped["University | None"] = relationship(
        back_populates="documents")
    category: Mapped["Category"] = relationship(back_populates="documents")
    document_type: Mapped["DocumentType | None"] = relationship(
        back_populates="documents")
    country: Mapped["Country | None"] = relationship()
    reviews: Mapped[list["DocumentReview"]] = relationship(
        back_populates="document")
