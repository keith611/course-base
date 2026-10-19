from pydantic import BaseModel, EmailStr, Field, field_validator


class CustomerRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=72)
    fullName: str | None = Field(default=None, max_length=255)

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, password: str) -> str:
        if len(password.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 UTF-8 bytes")
        return password


class CustomerLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, password: str) -> str:
        if len(password.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 UTF-8 bytes")
        return password


class CustomerOut(BaseModel):
    id: str
    email: str
    fullName: str | None = None

    @classmethod
    def from_model(cls, customer):
        return cls(id=customer.uuid, email=customer.email, fullName=customer.full_name)


class CustomerAuthResponse(BaseModel):
    accessToken: str
    tokenType: str = "bearer"
    customer: CustomerOut
