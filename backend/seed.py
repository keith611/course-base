"""Development seed data.

Run with: python seed.py

Creates countries, universities, categories, document types and a first
admin account. Documents must be added through the admin panel.
"""
from app.models import Admin, Category, Country, DocumentType, University
from app.database import Base, SessionLocal, engine
from app.auth.security import hash_password
from app.utils.slugify import make_slug
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))


ADMIN_EMAIL = os.environ.get("SEED_ADMIN_EMAIL", "admin@coursebase.example")
ADMIN_PASSWORD = os.environ.get("SEED_ADMIN_PASSWORD")

COUNTRIES = [
    ("Kenya", "KE"), ("Uganda", "UG"), ("South Africa", "ZA"),
    ("United Kingdom", "UK"), ("United States", "US"),
]

UNIVERSITIES = [
    ("University of Nairobi", "KE"), ("Kenyatta University", "KE"),
    ("Makerere University", "UG"), ("University of Cape Town", "ZA"),
    ("University of Oxford", "UK"), ("Harvard University", "US"),
]

CATEGORIES = [
    "Computer Science", "Information Technology", "Medicine", "Nursing", "Law",
    "Business", "Engineering", "Economics", "Mathematics", "Education",
]

DOCUMENT_TYPES = [
    "Past Paper", "Lecture Notes", "Assignment", "Revision Guide", "Exam",
    "CAT", "Quiz", "Study Guide", "Research Material", "Other",
]


def run():
    # convenience for quick local setup; use Alembic in real deployments
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(Admin).count() == 0:
            if (
                not ADMIN_PASSWORD
                or len(ADMIN_PASSWORD) < 12
                or len(ADMIN_PASSWORD.encode("utf-8")) > 72
            ):
                raise RuntimeError(
                    "Set SEED_ADMIN_PASSWORD to a unique 12-character password of at most 72 UTF-8 bytes"
                )
            db.add(Admin(email=ADMIN_EMAIL, password_hash=hash_password(
                ADMIN_PASSWORD), full_name="Platform Admin"))
            print(f"Created admin: {ADMIN_EMAIL}")

        country_by_code = {}
        for name, code in COUNTRIES:
            c = db.query(Country).filter(Country.code == code).first()
            if not c:
                c = Country(name=name, code=code)
                db.add(c)
                db.flush()
            country_by_code[code] = c

        uni_country_code = {"University of Nairobi": "KE", "Kenyatta University": "KE",
                            "Makerere University": "UG", "University of Cape Town": "ZA",
                            "University of Oxford": "UK", "Harvard University": "US"}
        uni_by_name = {}
        for name, _ in UNIVERSITIES:
            u = db.query(University).filter(University.name == name).first()
            if not u:
                u = University(name=name, slug=make_slug(
                    name), country_id=country_by_code[uni_country_code[name]].id)
                db.add(u)
                db.flush()
        cat_by_name = {}
        for name in CATEGORIES:
            cat = db.query(Category).filter(Category.name == name).first()
            if not cat:
                cat = Category(name=name, slug=make_slug(name))
                db.add(cat)
                db.flush()
            cat_by_name[name] = cat

        type_by_name = {}
        for name in DOCUMENT_TYPES:
            dt = db.query(DocumentType).filter(
                DocumentType.name == name).first()
            if not dt:
                dt = DocumentType(name=name)
                db.add(dt)
                db.flush()
            type_by_name[name] = dt

        db.commit()

        print("Seed complete.")
    finally:
        db.close()


if __name__ == "__main__":
    run()
