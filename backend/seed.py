"""Development seed data.

Run with: python seed.py

Creates countries, universities, categories, document types and a handful of
sample documents (matching the frontend's mock dataset so switching
VITE_USE_MOCK to false shows the same catalog), plus a first admin account.
Sample documents store a small placeholder text file — replace them with
real uploads through the admin panel before going to production.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from app.auth.security import hash_password
from app.database import Base, SessionLocal, engine
from app.models import Admin, Category, Country, Document, DocumentStatus, DocumentType, University
from app.services.storage import save_private_file
from app.utils.slugify import make_slug

ADMIN_EMAIL = os.environ.get("SEED_ADMIN_EMAIL", "admin@coursebase.example")
ADMIN_PASSWORD = os.environ.get("SEED_ADMIN_PASSWORD", "ChangeMe123!")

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

SAMPLE_DOCUMENTS = [
    dict(title="Database Systems Past Paper", university="University of Nairobi", category="Computer Science",
         doc_type="Past Paper", course="Database Systems", course_code="CSC 301", year=2025,
         semester="Semester 1", price=2.0, purchase_count=214),
    dict(title="Data Structures & Algorithms Lecture Notes", university="Kenyatta University", category="Computer Science",
         doc_type="Lecture Notes", course="Data Structures", course_code="CS 214", year=2024,
         semester="Semester 2", price=3.5, purchase_count=341),
    dict(title="Contract Law Revision Guide", university="Makerere University", category="Law",
         doc_type="Revision Guide", course="Contract Law", course_code="LAW 205", year=2025,
         semester="Semester 1", price=4.0, purchase_count=128),
    dict(title="Human Anatomy CAT 1", university="University of Cape Town", category="Medicine",
         doc_type="CAT", course="Human Anatomy", course_code="MED 110", year=2024,
         semester="Semester 1", price=2.5, purchase_count=96),
    dict(title="Macroeconomics Study Guide", university="University of Oxford", category="Economics",
         doc_type="Study Guide", course="Macroeconomics", course_code="ECON 201", year=2025,
         semester="Michaelmas", price=5.0, purchase_count=402),
    dict(title="Organic Chemistry Exam 2023", university="Harvard University", category="Medicine",
         doc_type="Exam", course="Organic Chemistry", course_code="CHEM 30A", year=2023,
         semester="Fall", price=3.0, purchase_count=187),
    dict(title="Financial Accounting Assignment Set", university="University of Nairobi", category="Business",
         doc_type="Assignment", course="Financial Accounting", course_code="BUS 150", year=2025,
         semester="Semester 2", price=2.0, purchase_count=73),
    dict(title="Calculus II Quiz Bank", university="Kenyatta University", category="Mathematics",
         doc_type="Quiz", course="Calculus II", course_code="MATH 202", year=2024,
         semester="Semester 1", price=1.5, purchase_count=251),
]


def run():
    Base.metadata.create_all(bind=engine)  # convenience for quick local setup; use Alembic in real deployments
    db = SessionLocal()
    try:
        if db.query(Admin).count() == 0:
            db.add(Admin(email=ADMIN_EMAIL, password_hash=hash_password(ADMIN_PASSWORD), full_name="Platform Admin"))
            print(f"Created admin: {ADMIN_EMAIL} / {ADMIN_PASSWORD} (change this password after first login)")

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
                u = University(name=name, slug=make_slug(name), country_id=country_by_code[uni_country_code[name]].id)
                db.add(u)
                db.flush()
            uni_by_name[name] = u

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
            dt = db.query(DocumentType).filter(DocumentType.name == name).first()
            if not dt:
                dt = DocumentType(name=name)
                db.add(dt)
                db.flush()
            type_by_name[name] = dt

        db.commit()

        for d in SAMPLE_DOCUMENTS:
            if db.query(Document).filter(Document.title == d["title"]).first():
                continue
            uni = uni_by_name[d["university"]]
            placeholder = (
                f"SAMPLE DEVELOPMENT DOCUMENT — {d['title']}\n"
                f"This is seed/demo content, not a real academic document. "
                f"Replace via the admin panel before going to production."
            ).encode()
            storage_key = save_private_file(placeholder, f"{make_slug(d['title'])}.pdf")

            db.add(Document(
                title=d["title"], slug=make_slug(d["title"], d["course"], str(d["year"])),
                description=f"Sample {d['doc_type'].lower()} for {d['course']} ({d['course_code']}), {d['year']}.",
                university_id=uni.id, category_id=cat_by_name[d["category"]].id,
                document_type_id=type_by_name[d["doc_type"]].id, country_id=uni.country_id,
                course=d["course"], course_code=d["course_code"], year=d["year"], semester=d["semester"],
                price=d["price"], currency="USD", status=DocumentStatus.published,
                private_file_path=storage_key, original_filename=f"{make_slug(d['title'])}.pdf",
                file_size_bytes=len(placeholder), purchase_count=d["purchase_count"],
            ))

        db.commit()
        print("Seed complete.")
    finally:
        db.close()


if __name__ == "__main__":
    run()
