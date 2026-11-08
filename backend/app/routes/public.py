import mimetypes

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import Text, cast, or_
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Category, Country, Document, DocumentStatus, DocumentType, University
from app.schemas.catalog import CategoryOut, CountryOut, DocumentTypeOut, UniversityOut
from app.schemas.document import DocumentListResponse, DocumentOut
from app.services.storage import StorageError, read_private_file

router = APIRouter(prefix="/api", tags=["public"])


@router.get("/universities", response_model=list[UniversityOut])
def list_universities(db: Session = Depends(get_db)):
    unis = db.query(University).filter(University.status ==
                                       "active").order_by(University.name).all()
    return [UniversityOut.from_model(u) for u in unis]


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    cats = db.query(Category).filter(Category.status == "active").order_by(
        Category.sort_order, Category.name).all()
    return [CategoryOut.from_model(c) for c in cats]


@router.get("/document-types", response_model=list[str])
def list_document_types(db: Session = Depends(get_db)):
    types = db.query(DocumentType).filter(DocumentType.status ==
                                          "active").order_by(DocumentType.name).all()
    return [t.name for t in types]


@router.get("/countries", response_model=list[CountryOut])
def list_countries(db: Session = Depends(get_db)):
    return db.query(Country).order_by(Country.name).all()


@router.get("/documents", response_model=DocumentListResponse)
def search_documents(
    q: str | None = None,
    universityId: str | None = None,
    categoryId: str | None = None,
    countryId: str | None = None,
    documentType: str | None = None,
    year: int | None = None,
    semester: str | None = None,
    minPrice: float | None = None,
    maxPrice: float | None = None,
    sort: str = "popular",
    page: int = Query(1, ge=1),
    pageSize: int = Query(24, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Document)
        .options(joinedload(Document.university), joinedload(Document.category),
                 joinedload(Document.document_type), joinedload(Document.country))
        .filter(Document.status == DocumentStatus.published)
    )

    if q:
        like = f"%{q}%"
        query = query.outerjoin(University).join(Category).filter(
            or_(
                Document.title.ilike(like), Document.course.ilike(like),
                Document.course_code.ilike(like), Document.subject.ilike(like),
                cast(Document.keywords, Text).ilike(like),
                University.name.ilike(like), Category.name.ilike(like),
            )
        )
    if universityId:
        query = query.filter(Document.university_id == int(universityId))
    if categoryId:
        query = query.filter(Document.category_id == int(categoryId))
    if countryId:
        query = query.filter(Document.country_id == int(countryId))
    if documentType:
        query = query.join(DocumentType).filter(
            DocumentType.name == documentType)
    if year:
        query = query.filter(Document.year == year)
    if semester:
        query = query.filter(Document.semester == semester)
    if minPrice is not None:
        query = query.filter(Document.price >= minPrice)
    if maxPrice is not None:
        query = query.filter(Document.price <= maxPrice)

    if sort == "price_asc":
        query = query.order_by(Document.price.asc())
    elif sort == "price_desc":
        query = query.order_by(Document.price.desc())
    elif sort == "newest":
        query = query.order_by(Document.year.desc(),
                               Document.created_at.desc())
    else:
        query = query.order_by(Document.purchase_count.desc())

    total = query.count()
    results = query.offset((page - 1) * pageSize).limit(pageSize).all()

    return DocumentListResponse(results=[DocumentOut.from_model(d) for d in results], total=total)


@router.get("/documents/{document_uuid}", response_model=DocumentOut)
def get_document(document_uuid: str, db: Session = Depends(get_db)):
    doc = (
        db.query(Document)
        .options(joinedload(Document.university), joinedload(Document.category),
                 joinedload(Document.document_type), joinedload(Document.country))
        .filter(Document.uuid == document_uuid, Document.status == DocumentStatus.published)
        .first()
    )
    if not doc:
        raise HTTPException(404, "Document not found")
    return DocumentOut.from_model(doc)


@router.get("/documents/{document_uuid}/preview")
def get_document_preview(document_uuid: str, db: Session = Depends(get_db)):
    doc = db.query(Document).filter(
        Document.uuid == document_uuid,
        Document.status == DocumentStatus.published,
    ).first()
    preview_paths = []
    if doc:
        preview_paths = doc.preview_page_paths or (
            [doc.preview_file_path] if doc.preview_file_path else [])
    if not doc or not preview_paths:
        raise HTTPException(404, "Document preview not found")
    return _preview_response(preview_paths[0])


@router.get("/documents/{document_uuid}/preview/{page_number}")
def get_document_preview_page(
    document_uuid: str,
    page_number: int,
    db: Session = Depends(get_db),
):
    doc = db.query(Document).filter(
        Document.uuid == document_uuid,
        Document.status == DocumentStatus.published,
    ).first()
    preview_paths = []
    if doc:
        preview_paths = doc.preview_page_paths or (
            [doc.preview_file_path] if doc.preview_file_path else [])
    if not doc or page_number < 1 or page_number > len(preview_paths):
        raise HTTPException(404, "Document preview page not found")
    return _preview_response(preview_paths[page_number - 1])


def _preview_response(storage_key: str) -> Response:
    try:
        image_bytes = read_private_file(storage_key)
    except StorageError as error:
        raise HTTPException(502, "Document preview is temporarily unavailable") from error

    media_type = mimetypes.guess_type(storage_key)[0] or "image/jpeg"
    return Response(
        content=image_bytes,
        media_type=media_type,
        headers={"Cache-Control": "public, max-age=300"},
    )
