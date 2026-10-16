from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_customer
from app.auth.jwt import create_access_token
from app.auth.security import hash_password, verify_password
from app.database import get_db
from app.models import Customer
from app.schemas.customer import CustomerAuthResponse, CustomerLogin, CustomerOut, CustomerRegister

router = APIRouter(prefix="/api/auth", tags=["customer-auth"])


def _auth_response(customer: Customer) -> CustomerAuthResponse:
    token = create_access_token(customer.uuid, token_type="customer_access")
    return CustomerAuthResponse(accessToken=token, customer=CustomerOut.from_model(customer))


@router.post("/register", response_model=CustomerAuthResponse, status_code=status.HTTP_201_CREATED)
def register_customer(payload: CustomerRegister, db: Session = Depends(get_db)):
    email = str(payload.email).strip().lower()
    existing = db.query(Customer).filter(
        func.lower(Customer.email) == email).first()
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "An account with this email already exists")

    customer = Customer(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=(payload.fullName or "").strip() or None,
    )
    db.add(customer)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "An account with this email already exists")
    db.refresh(customer)
    return _auth_response(customer)


@router.post("/login", response_model=CustomerAuthResponse)
def login_customer(payload: CustomerLogin, db: Session = Depends(get_db)):
    email = str(payload.email).strip().lower()
    customer = db.query(Customer).filter(
        func.lower(Customer.email) == email).first()
    if not customer or not customer.is_active or not verify_password(payload.password, customer.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED,
                            "Invalid email or password")
    return _auth_response(customer)


@router.get("/me", response_model=CustomerOut)
def get_customer_me(customer: Customer = Depends(get_current_customer)):
    return CustomerOut.from_model(customer)
