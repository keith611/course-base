from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session, joinedload

from app.auth.dependencies import get_current_admin
from app.database import get_db
from app.models import Admin, Document, DocumentAccess, DocumentReview, DocumentStatus, Order
from app.schemas.document import DocumentAdminOut, DocumentUpdate
from app.services.document_preview import DocumentPreviewError, render_pdf_page
from app.services.storage import delete_private_file, save_private_file
from app.utils.slugify import make_slug

router = APIRouter(prefix="/api/admin/documents", tags=["admin-documents"])

MAX_UPLOAD_BYTES = 25 * 1024 * 1024  # 25MB
MAX_PREVIEW_BYTES = 5 * 1024 * 1024
ALLOWED_EXTENSIONS = {".pdf", ".doc", ".docx"}


def _doc_options(query):
    return query.options(
        joinedload(Document.university), joinedload(Document.category),
        joinedload(Document.document_type), joinedload(Document.country),
    )


def _get_or_404(uuid_: str, db: Session) -> Document:
    doc = _doc_options(db.query(Document)).filter(
        Document.uuid == uuid_).first()
    if not doc:
        raise HTTPException(404, "Document not found")
    return doc


def _get_preview_image(
    extension: str,
    file_bytes: bytes,
    preview_file: UploadFile | None,
    cover_page: int,
) -> tuple[bytes, str, str]:
    if preview_file:
        preview_bytes = preview_file.file.read()
        if len(preview_bytes) > MAX_PREVIEW_BYTES:
            raise HTTPException(
                400, "Title-page preview exceeds the 5MB limit")
        if preview_bytes.startswith(b"\xff\xd8\xff"):
            return preview_bytes, ".jpg", "image/jpeg"
        if preview_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            return preview_bytes, ".png", "image/png"
        if preview_bytes.startswith(b"RIFF") and preview_bytes[8:12] == b"WEBP":
            return preview_bytes, ".webp", "image/webp"
        raise HTTPException(
            400, "Title-page preview must be a JPEG, PNG, or WebP image")

    if extension != ".pdf":
        raise HTTPException(
            400, "Upload a JPG title-page preview for DOC or DOCX files")
    try:
        return render_pdf_page(file_bytes, cover_page), ".jpg", "image/jpeg"
    except DocumentPreviewError as error:
        raise HTTPException(400, str(error)) from error


@router.get("", response_model=dict)
def list_documents(
    q: str | None = None,
    status: str | None = None,
    missingPreview: bool = False,
    universityId: int | None = None,
    categoryId: int | None = None,
    page: int = Query(1, ge=1),
    pageSize: int = Query(25, ge=1, le=100),
    sort: str = "newest",
    admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    query = _doc_options(db.query(Document))

    if q:
        like = f"%{q}%"
        query = query.filter(Document.title.ilike(like))
    if status:
        query = query.filter(Document.status == status)
    if missingPreview:
        query = query.filter(
            Document.preview_file_path.is_(None),
            Document.preview_url.is_(None),
            Document.thumbnail_url.is_(None),
        )
    if universityId:
        query = query.filter(Document.university_id == universityId)
    if categoryId:
        query = query.filter(Document.category_id == categoryId)

    if sort == "sales":
        query = query.order_by(Document.purchase_count.desc())
    elif sort == "price":
        query = query.order_by(Document.price.desc())
    else:
        query = query.order_by(Document.created_at.desc())

    total = query.count()
    docs = query.offset((page - 1) * pageSize).limit(pageSize).all()
    return {"results": [DocumentAdminOut.from_model(d) for d in docs], "total": total}


@router.get("/{document_uuid}", response_model=DocumentAdminOut)
def get_document(document_uuid: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return DocumentAdminOut.from_model(_get_or_404(document_uuid, db))


@router.post("", response_model=DocumentAdminOut)
def create_document(
    title: str = Form(...),
    description: str | None = Form(None),
    universityId: int | None = Form(None),
    categoryId: int = Form(...),
    documentTypeId: int | None = Form(None),
    countryId: int | None = Form(None),
    faculty: str | None = Form(None),
    course: str = Form(...),
    courseCode: str | None = Form(None),
    subject: str | None = Form(None),
    year: int | None = Form(None),
    semester: str | None = Form(None),
    price: float = Form(...),
    currency: str = Form("USD"),
    status: str = Form("draft"),
    thumbnailUrl: str | None = Form(None),
    file: UploadFile = File(...),
    previewFile: UploadFile | None = File(None),
    coverPage: int = Form(1, ge=1),
    admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    import os
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            400, f"Unsupported file type '{ext}'. Allowed: {', '.join(ALLOWED_EXTENSIONS)}")

    file_bytes = file.file.read()
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(400, "File exceeds the 25MB upload limit")
    if len(file_bytes) == 0:
        raise HTTPException(400, "Uploaded file is empty")

    preview_bytes, preview_extension, preview_content_type = _get_preview_image(
        ext, file_bytes, previewFile, coverPage
    )

    if status not in [s.value for s in DocumentStatus]:
        raise HTTPException(400, f"Invalid status '{status}'")

    storage_key = save_private_file(file_bytes, file.filename)
    try:
        preview_key = save_private_file(
            preview_bytes,
            f"title-page{preview_extension}",
            folder="previews",
            content_type=preview_content_type,
        )
    except Exception:
        delete_private_file(storage_key)
        raise

    doc = Document(
        title=title, slug=make_slug(title, course, str(year) if year is not None else None), description=description,
        university_id=universityId, category_id=categoryId, document_type_id=documentTypeId,
        country_id=countryId, faculty=faculty, course=course, course_code=courseCode,
        subject=subject, year=year, semester=semester, price=price, currency=currency,
        thumbnail_url=thumbnailUrl, preview_file_path=preview_key, status=DocumentStatus(
            status),
        private_file_path=storage_key, original_filename=file.filename, file_size_bytes=len(
            file_bytes),
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return DocumentAdminOut.from_model(_get_or_404(doc.uuid, db))


@router.put("/{document_uuid}", response_model=DocumentAdminOut)
def update_document(
    document_uuid: str, payload: DocumentUpdate,
    admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db),
):
    doc = _get_or_404(document_uuid, db)
    data = payload.model_dump(exclude_unset=True)

    field_map = {
        "universityId": "university_id", "categoryId": "category_id",
        "documentTypeId": "document_type_id", "countryId": "country_id",
        "courseCode": "course_code", "thumbnailUrl": "thumbnail_url",
    }
    for key, value in data.items():
        if key == "status":
            if value not in [s.value for s in DocumentStatus]:
                raise HTTPException(400, f"Invalid status '{value}'")
            doc.status = DocumentStatus(value)
        else:
            setattr(doc, field_map.get(key, key), value)

    db.commit()
    return DocumentAdminOut.from_model(_get_or_404(document_uuid, db))


@router.post("/{document_uuid}/publish", response_model=DocumentAdminOut)
def publish_document(document_uuid: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    doc = _get_or_404(document_uuid, db)
    doc.status = DocumentStatus.published
    db.commit()
    return DocumentAdminOut.from_model(doc)


@router.post("/{document_uuid}/unpublish", response_model=DocumentAdminOut)
def unpublish_document(document_uuid: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    doc = _get_or_404(document_uuid, db)
    doc.status = DocumentStatus.unpublished
    db.commit()
    return DocumentAdminOut.from_model(doc)


@router.post("/{document_uuid}/archive", response_model=DocumentAdminOut)
def archive_document(document_uuid: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    doc = _get_or_404(document_uuid, db)
    doc.status = DocumentStatus.archived
    db.commit()
    return DocumentAdminOut.from_model(doc)


@router.post("/{document_uuid}/replace-file", response_model=DocumentAdminOut)
def replace_document_file(
    document_uuid: str,
    file: UploadFile = File(...),
    previewFile: UploadFile | None = File(None),
    coverPage: int = Form(1, ge=1),
    admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db),
):
    import os
    doc = _get_or_404(document_uuid, db)
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            400, f"Unsupported file type '{ext}'. Allowed: {', '.join(ALLOWED_EXTENSIONS)}")

    file_bytes = file.file.read()
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(400, "File exceeds the 25MB upload limit")
    if len(file_bytes) == 0:
        raise HTTPException(400, "Uploaded file is empty")

    preview_bytes, preview_extension, preview_content_type = _get_preview_image(
        ext, file_bytes, previewFile, coverPage
    )

    old_key = doc.private_file_path
    old_preview_key = doc.preview_file_path
    doc.private_file_path = save_private_file(file_bytes, file.filename)
    try:
        doc.preview_file_path = save_private_file(
            preview_bytes,
            f"title-page{preview_extension}",
            folder="previews",
            content_type=preview_content_type,
        )
    except Exception:
        delete_private_file(doc.private_file_path)
        doc.private_file_path = old_key
        raise
    doc.original_filename = file.filename
    doc.file_size_bytes = len(file_bytes)
    db.commit()
    delete_private_file(old_key)
    if old_preview_key:
        delete_private_file(old_preview_key)
    return DocumentAdminOut.from_model(doc)


@router.post("/{document_uuid}/replace-preview", response_model=DocumentAdminOut)
def replace_document_preview(
    document_uuid: str,
    previewFile: UploadFile = File(...),
    admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    doc = _get_or_404(document_uuid, db)
    preview_bytes, preview_extension, preview_content_type = _get_preview_image(
        ".jpg", b"", previewFile, 1
    )
    old_preview_key = doc.preview_file_path
    doc.preview_file_path = save_private_file(
        preview_bytes,
        f"title-page{preview_extension}",
        folder="previews",
        content_type=preview_content_type,
    )
    db.commit()
    if old_preview_key:
        delete_private_file(old_preview_key)
    return DocumentAdminOut.from_model(_get_or_404(document_uuid, db))


@router.delete("/{document_uuid}")
def delete_document(document_uuid: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    """Soft-delete: archives rather than removing the record, preserving
    order/access history that references this document.
    """
    doc = _get_or_404(document_uuid, db)
    doc.status = DocumentStatus.archived
    db.commit()
    return {"archived": True}


@router.delete("/{document_uuid}/permanent")
def permanently_delete_document(
    document_uuid: str,
    admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    doc = _get_or_404(document_uuid, db)
    has_orders = db.query(Order.id).filter(Order.document_id == doc.id).first()
    has_access = db.query(DocumentAccess.id).filter(
        DocumentAccess.document_id == doc.id
    ).first()
    if has_orders or has_access:
        raise HTTPException(
            409, "Cannot permanently delete a document with purchase or access history"
        )

    file_keys = [doc.private_file_path, doc.preview_file_path]
    db.query(DocumentReview).filter(
        DocumentReview.document_id == doc.id
    ).delete(synchronize_session=False)
    db.delete(doc)
    db.commit()

    for file_key in file_keys:
        if file_key:
            delete_private_file(file_key)
    return {"deleted": True}
