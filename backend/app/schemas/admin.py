from pydantic import BaseModel, EmailStr, Field, field_validator


class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, password: str) -> str:
        if len(password.encode("utf-8")) > 72:
            raise ValueError("Password must be at most 72 UTF-8 bytes")
        return password


class AdminLoginResponse(BaseModel):
    accessToken: str
    tokenType: str = "bearer"
    admin: "AdminOut"


class AdminOut(BaseModel):
    id: str
    email: str
    fullName: str | None = None

    @classmethod
    def from_model(cls, m):
        return cls(id=m.uuid, email=m.email, fullName=m.full_name)


AdminLoginResponse.model_rebuild()
