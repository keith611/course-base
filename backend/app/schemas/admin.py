from pydantic import BaseModel, EmailStr


class AdminLoginRequest(BaseModel):
    email: EmailStr
    password: str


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
