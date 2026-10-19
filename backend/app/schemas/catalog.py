from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class CountryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    code: str


class CountryCreate(BaseModel):
    name: str
    code: str


class UniversityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    slug: str
    countryId: int
    description: str | None = None
    logoUrl: str | None = None
    imageUrl: str | None = None
    status: str

    @classmethod
    def from_model(cls, m):
        return cls(
            id=m.id, name=m.name, slug=m.slug, countryId=m.country_id,
            description=m.description, logoUrl=m.logo_url, imageUrl=m.image_url, status=m.status,
        )


class UniversityCreate(BaseModel):
    name: str
    countryId: int
    description: str | None = None
    logoUrl: str | None = None
    imageUrl: str | None = None


class UniversityUpdate(BaseModel):
    name: str | None = None
    countryId: int | None = None
    description: str | None = None
    logoUrl: str | None = None
    imageUrl: str | None = None
    status: str | None = None


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    slug: str
    description: str | None = None
    imageUrl: str | None = None
    status: str

    @classmethod
    def from_model(cls, m):
        return cls(id=m.id, name=m.name, slug=m.slug, description=m.description, imageUrl=m.image_url, status=m.status)


class CategoryCreate(BaseModel):
    name: str
    description: str | None = None
    imageUrl: str | None = None


class CourseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str


class CourseCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)


class CatalogNamesImport(BaseModel):
    names: list[str] = Field(min_length=1, max_length=2000)


class CategoryUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    imageUrl: str | None = None
    status: str | None = None
    sortOrder: int | None = None


class DocumentTypeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    status: str
