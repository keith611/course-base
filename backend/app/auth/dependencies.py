from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth.jwt import decode_access_token
from app.database import get_db
from app.models import Admin, Customer

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_admin(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Admin:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")

    payload = decode_access_token(credentials.credentials)
    if payload is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED,
                            "Invalid or expired token")

    admin = db.query(Admin).filter(Admin.uuid == payload.get("sub")).first()
    if admin is None or not admin.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED,
                            "Admin account not found or disabled")

    return admin


def get_current_customer(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Customer:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED,
                            "Sign in to purchase documents")

    payload = decode_access_token(
        credentials.credentials, expected_type="customer_access")
    if payload is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED,
                            "Invalid or expired customer session")

    customer = db.query(Customer).filter(
        Customer.uuid == payload.get("sub")).first()
    if customer is None or not customer.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED,
                            "Customer account not found or disabled")

    return customer
