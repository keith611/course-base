from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_admin
from app.database import get_db
from app.models import Admin, Category, Country, DocumentType, University
from app.schemas.catalog import (
    CategoryCreate,
    CategoryOut,
    CategoryUpdate,
    CountryCreate,
    CountryOut,
    DocumentTypeOut,
    UniversityCreate,
    UniversityOut,
    UniversityUpdate,
)
from app.utils.slugify import make_slug

router = APIRouter(prefix="/api/admin", tags=["admin-catalog"])


# --- Universities ------------------------------------------------------------

@router.get("/universities", response_model=list[UniversityOut])
def admin_list_universities(admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return [UniversityOut.from_model(u) for u in db.query(University).order_by(University.name).all()]


@router.post("/universities", response_model=UniversityOut)
def create_university(payload: UniversityCreate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    if not db.query(Country).filter(Country.id == payload.countryId).first():
        raise HTTPException(400, "Unknown countryId")
    uni = University(
        name=payload.name, slug=make_slug(payload.name), country_id=payload.countryId,
        description=payload.description, logo_url=payload.logoUrl, image_url=payload.imageUrl,
    )
    db.add(uni)
    db.commit()
    db.refresh(uni)
    return UniversityOut.from_model(uni)


@router.put("/universities/{university_id}", response_model=UniversityOut)
def update_university(university_id: int, payload: UniversityUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    uni = db.query(University).filter(University.id == university_id).first()
    if not uni:
        raise HTTPException(404, "University not found")
    data = payload.model_dump(exclude_unset=True)
    field_map = {"countryId": "country_id", "logoUrl": "logo_url", "imageUrl": "image_url"}
    for key, value in data.items():
        setattr(uni, field_map.get(key, key), value)
    db.commit()
    return UniversityOut.from_model(uni)


@router.post("/universities/{university_id}/disable", response_model=UniversityOut)
def disable_university(university_id: int, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    uni = db.query(University).filter(University.id == university_id).first()
    if not uni:
        raise HTTPException(404, "University not found")
    uni.status = "disabled"
    db.commit()
    return UniversityOut.from_model(uni)


# --- Categories ----------------------------------------------------------------

@router.get("/categories", response_model=list[CategoryOut])
def admin_list_categories(admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return [CategoryOut.from_model(c) for c in db.query(Category).order_by(Category.sort_order, Category.name).all()]


@router.post("/categories", response_model=CategoryOut)
def create_category(payload: CategoryCreate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    cat = Category(name=payload.name, slug=make_slug(payload.name), description=payload.description, image_url=payload.imageUrl)
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return CategoryOut.from_model(cat)


@router.put("/categories/{category_id}", response_model=CategoryOut)
def update_category(category_id: int, payload: CategoryUpdate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(404, "Category not found")
    data = payload.model_dump(exclude_unset=True)
    field_map = {"imageUrl": "image_url", "sortOrder": "sort_order"}
    for key, value in data.items():
        setattr(cat, field_map.get(key, key), value)
    db.commit()
    return CategoryOut.from_model(cat)


@router.post("/categories/{category_id}/disable", response_model=CategoryOut)
def disable_category(category_id: int, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(404, "Category not found")
    cat.status = "disabled"
    db.commit()
    return CategoryOut.from_model(cat)


# --- Countries -----------------------------------------------------------------

@router.get("/countries", response_model=list[CountryOut])
def admin_list_countries(admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return db.query(Country).order_by(Country.name).all()


@router.post("/countries", response_model=CountryOut)
def create_country(payload: CountryCreate, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    country = Country(name=payload.name, code=payload.code.upper())
    db.add(country)
    db.commit()
    db.refresh(country)
    return country


# --- Document types --------------------------------------------------------------

@router.get("/document-types", response_model=list[DocumentTypeOut])
def admin_list_document_types(admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    return db.query(DocumentType).order_by(DocumentType.name).all()


@router.post("/document-types", response_model=DocumentTypeOut)
def create_document_type(name: str, admin: Admin = Depends(get_current_admin), db: Session = Depends(get_db)):
    dt = DocumentType(name=name)
    db.add(dt)
    db.commit()
    db.refresh(dt)
    return dt
