"""Create an admin account.

Usage: python create_admin.py admin@example.com "a strong password" "Full Name"
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from app.auth.security import hash_password
from app.database import SessionLocal
from app.models import Admin


def main():
    if len(sys.argv) < 3:
        print("Usage: python create_admin.py <email> <password> [full name]")
        sys.exit(1)

    email, password = sys.argv[1], sys.argv[2]
    full_name = sys.argv[3] if len(sys.argv) > 3 else None

    db = SessionLocal()
    try:
        if db.query(Admin).filter(Admin.email == email).first():
            print(f"An admin with email {email} already exists.")
            sys.exit(1)
        db.add(Admin(email=email, password_hash=hash_password(password), full_name=full_name))
        db.commit()
        print(f"Admin created: {email}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
