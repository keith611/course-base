import io
import zipfile

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from sqlalchemy.orm import Session, joinedload

from app.auth.dependencies import get_current_admin
from app.database import get_db
from app.models import Admin, Document, DocumentAccess, DocumentReview, DocumentStatus, Order
from app.schemas.document import DocumentAdminOut, DocumentUpdate
from app.services.document_preview import (
    DocumentPreviewError,
    generate_document_previews,
)
from app.services.storage import delete_private_file, save_private_file
from app.utils.slugify import make_slug

router = APIRouter(prefix="/api/admin/documents", tags=["admin-documents"])

MAX_UPLOAD_BYTES = 25 * 1024 * 1024  # 25MB
ALLOWED_EXTENSIONS = {".pdf", ".doc", ".docx"}


def _validate_upload_content(extension: str, file_bytes: bytes) -> None:
    """Reject extension/content mismatches and suspicious DOCX archives."""
    if extension == ".pdf":
        if not file_bytes.startswith(b"%PDF-"):
            raise HTTPException(400, "The uploaded file is not a valid PDF")
        return
    if extension == ".doc":
        if not file_bytes.startswith(bytes.fromhex("D0CF11E0A1B11AE1")):
            raise HTTPException(400, "The uploaded file is not a valid DOC file")
        return
    if extension == ".docx":
        try:
            with zipfile.ZipFile(io.BytesIO(file_bytes)) as archive:
                names = set(archive.namelist())
                infos = archive.infolist()
                total_uncompressed = sum(item.file_size for item in infos)
                if ("[Content_Types].xml" not in names
                        or "word/document.xml" not in names
                        or len(infos) > 2000
                        or total_uncompressed > 100 * 1024 * 1024
                        or any(item.file_size > 0 and item.compress_size == 0
                               for item in infos)
                        or any(item.compress_size > 0 and
                               item.file_size / item.compress_size > 100
                               for item in infos)):
                    raise HTTPException(400, "The uploaded DOCX file is invalid or unsafe")
        except zipfile.BadZipFile as error:
            raise HTTPException(400, "The uploaded file is not a valid DOCX") from error
        return
    raise HTTPException(400, "Unsupported document type")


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


def _generate_preview_images(extension: str, file_bytes: bytes, filename: str) -> list[bytes]:
    try:
        return generate_document_previews(extension, file_bytes, filename)
    except DocumentPreviewError as error:
        raise HTTPException(400, str(error)) from error


def _save_preview_images(preview_images: list[bytes]) -> list[str]:
    preview_keys = []
    try:
        for page_number, preview_bytes in enumerate(preview_images, start=1):
            preview_keys.append(save_private_file(
                preview_bytes,
                f"page-{page_number}.jpg",
                folder="previews",
                content_type="image/jpeg",
            ))
    except Exception:
        _delete_private_files(preview_keys)
        raise
    return preview_keys


def _preview_keys(doc: Document) -> list[str]:
    return list(doc.preview_page_paths or ([doc.preview_file_path] if doc.preview_file_path else []))


def _delete_private_files(file_keys: list[str | None]) -> None:
    for file_key in dict.fromkeys(key for key in file_keys if key):
        delete_private_file(file_key)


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
            Document.preview_page_paths.is_(None),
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
    keywords: list[str] = Form([]),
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
    admin: Admin = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    import os
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            400, f"Unsupported file type '{ext}'. Allowed: {', '.join(ALLOWED_EXTENSIONS)}")

    file_bytes = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(400, "File exceeds the 25MB upload limit")
    if len(file_bytes) == 0:
        raise HTTPException(400, "Uploaded file is empty")
    _validate_upload_content(ext, file_bytes)

    preview_images = _generate_preview_images(ext, file_bytes, file.filename or "document")

    if status not in [s.value for s in DocumentStatus]:
        raise HTTPException(400, f"Invalid status '{status}'")

    storage_key = save_private_file(file_bytes, file.filename)
    preview_keys = []
    try:
        preview_keys = _save_preview_images(preview_images)
        doc = Document(
            title=title, slug=make_slug(title, course, str(year) if year is not None else None), description=description,
            keywords=list(dict.fromkeys(keyword.strip() for keyword in keywords if keyword.strip())),
            university_id=universityId, category_id=categoryId, document_type_id=documentTypeId,
            country_id=countryId, faculty=faculty, course=course, course_code=courseCode,
            subject=subject, year=year, semester=semester, price=price, currency=currency,
            thumbnail_url=thumbnailUrl, preview_file_path=preview_keys[0], preview_page_paths=preview_keys,
            status=DocumentStatus(status), private_file_path=storage_key,
            original_filename=file.filename, file_size_bytes=len(file_bytes),
        )
        db.add(doc)
        db.commit()
        db.refresh(doc)
    except Exception:
        db.rollback()
        _delete_private_files([storage_key, *preview_keys])
        raise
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
    admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db),
):
    import os
    doc = _get_or_404(document_uuid, db)
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            400, f"Unsupported file type '{ext}'. Allowed: {', '.join(ALLOWED_EXTENSIONS)}")

    file_bytes = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(file_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(400, "File exceeds the 25MB upload limit")
    if len(file_bytes) == 0:
        raise HTTPException(400, "Uploaded file is empty")
    _validate_upload_content(ext, file_bytes)

    preview_images = _generate_preview_images(ext, file_bytes, file.filename or "document")

    old_key = doc.private_file_path
    old_preview_keys = _preview_keys(doc)
    new_key = save_private_file(file_bytes, file.filename)
    new_preview_keys = []
    try:
        new_preview_keys = _save_preview_images(preview_images)
        doc.private_file_path = new_key
        doc.preview_file_path = new_preview_keys[0]
        doc.preview_page_paths = new_preview_keys
        doc.original_filename = file.filename
        doc.file_size_bytes = len(file_bytes)
        db.commit()
    except Exception:
        db.rollback()
        _delete_private_files([new_key, *new_preview_keys])
        raise
    _delete_private_files([old_key, *old_preview_keys])
    return DocumentAdminOut.from_model(doc)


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

    file_keys = [doc.private_file_path, *_preview_keys(doc)]
    db.query(DocumentReview).filter(
        DocumentReview.document_id == doc.id
    ).delete(synchronize_session=False)
    db.delete(doc)
    db.commit()

    _delete_private_files(file_keys)
    return {"deleted": True}
