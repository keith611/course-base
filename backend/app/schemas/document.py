from pydantic import BaseModel, ConfigDict, Field


class DocumentOut(BaseModel):
    """Public-facing document shape. Never includes private_file_path —
    only signed URLs generated per-request are handed to purchasers.
    """
    model_config = ConfigDict(from_attributes=True)

    id: str  # uuid, used as the public identifier
    title: str
    description: str | None = None
    keywords: list[str] = Field(default_factory=list)
    universityId: str | None
    universityName: str | None
    categoryId: str
    categoryName: str
    documentType: str | None
    faculty: str | None = None
    course: str
    courseCode: str | None = None
    subject: str | None = None
    country: str | None = None
    year: int | None
    semester: str | None = None
    price: float
    currency: str
    ratingAverage: float
    reviewCount: int
    thumbnailUrl: str | None = None
    previewUrl: str | None = None
    previewUrls: list[str]
    previewPageCount: int
    status: str
    purchaseCount: int

    @classmethod
    def from_model(cls, m):
        preview_paths = m.preview_page_paths or (
            [m.preview_file_path] if m.preview_file_path else [])
        preview_urls = [
            f"/api/documents/{m.uuid}/preview/{page_number}"
            for page_number in range(1, len(preview_paths) + 1)
        ]
        preview_url = preview_urls[0] if preview_urls else m.preview_url
        return cls(
            id=m.uuid, title=m.title, description=m.description,
            keywords=m.keywords or [],
            universityId=str(m.university_id) if m.university_id is not None else None,
            universityName=m.university.name if m.university else None,
            categoryId=str(m.category_id), categoryName=m.category.name,
            documentType=m.document_type.name if m.document_type else None, faculty=m.faculty,
            course=m.course, courseCode=m.course_code, subject=m.subject,
            country=m.country.name if m.country else None,
            year=m.year, semester=m.semester, price=float(m.price), currency=m.currency,
            ratingAverage=float(m.rating_average or 0), reviewCount=m.review_count,
            thumbnailUrl=m.thumbnail_url or preview_url, previewUrl=preview_url,
            previewUrls=preview_urls, previewPageCount=len(preview_urls),
            status=m.status.value if hasattr(m.status, "value") else m.status,
            purchaseCount=m.purchase_count,
        )


class DocumentListResponse(BaseModel):
    results: list[DocumentOut]
    total: int


class DocumentAdminOut(DocumentOut):
    downloadCount: int
    originalFilename: str | None = None
    createdAt: str
    updatedAt: str

    @classmethod
    def from_model(cls, m):
        base = DocumentOut.from_model(m)
        return cls(
            **base.model_dump(),
            downloadCount=m.download_count,
            originalFilename=m.original_filename,
            createdAt=m.created_at.isoformat(),
            updatedAt=m.updated_at.isoformat(),
        )


class DocumentCreate(BaseModel):
    title: str
    description: str | None = None
    keywords: list[str] = Field(default_factory=list)
    universityId: int | None = None
    categoryId: int
    documentTypeId: int | None = None
    countryId: int | None = None
    faculty: str | None = None
    course: str
    courseCode: str | None = None
    subject: str | None = None
    year: int | None = None
    semester: str | None = None
    price: float
    currency: str = "USD"
    thumbnailUrl: str | None = None
    status: str = "draft"


class DocumentUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    keywords: list[str] | None = None
    universityId: int | None = None
    categoryId: int | None = None
    documentTypeId: int | None = None
    countryId: int | None = None
    faculty: str | None = None
    course: str | None = None
    courseCode: str | None = None
    subject: str | None = None
    year: int | None = None
    semester: str | None = None
    price: float | None = None
    currency: str | None = None
    thumbnailUrl: str | None = None
    status: str | None = None
