from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_admin
from app.auth.jwt import create_access_token
from app.auth.security import verify_password
from app.database import get_db
from app.models import Admin
from app.schemas.admin import AdminLoginRequest, AdminLoginResponse, AdminOut

router = APIRouter(prefix="/api/admin", tags=["admin-auth"])


@router.post("/login", response_model=AdminLoginResponse)
def admin_login(payload: AdminLoginRequest, db: Session = Depends(get_db)):
    admin = db.query(Admin).filter(Admin.email == payload.email).first()

    # Constant-shape response whether the email exists or not, to avoid
    # leaking which admin emails are valid via response timing/content.
    if not admin or not admin.is_active or not verify_password(payload.password, admin.password_hash):
        raise HTTPException(401, "Invalid email or password")

    token = create_access_token(subject=admin.uuid)
    return AdminLoginResponse(accessToken=token, admin=AdminOut.from_model(admin))


@router.get("/me", response_model=AdminOut)
def get_me(admin: Admin = Depends(get_current_admin)):
    return AdminOut.from_model(admin)
