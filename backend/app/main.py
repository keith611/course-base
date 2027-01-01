import logging

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routes import (
    access,
    admin_analytics,
    admin_auth,
    admin_catalog,
    admin_documents,
    admin_purchases,
    admin_reviews,
    customer_auth,
    orders,
    payments,
    polar_webhook,
    public,
    reviews,
)

logging.basicConfig(level=logging.INFO)
settings = get_settings()

app = FastAPI(
    title="Coursebase API",
    description="Backend for the Coursebase academic document marketplace.",
    version="0.1.0",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
    openapi_url=None if settings.is_production else "/openapi.json",
)

if settings.is_production and (
    len(settings.jwt_secret) < 32
    or settings.jwt_secret == "change-this-to-a-long-random-string"
):
    raise RuntimeError(
        "Production requires a unique JWT_SECRET of at least 32 characters")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    # Structured, predictable error shape for the frontend — never leaks
    # stack traces or internal details.
    return JSONResponse(status_code=exc.status_code, content={"message": exc.detail})


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault(
        "Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault(
        "Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    if settings.is_production:
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=31536000")
    return response


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(public.router)
app.include_router(reviews.router)
app.include_router(orders.router)
app.include_router(payments.router)
app.include_router(polar_webhook.router)
app.include_router(access.router)
app.include_router(admin_auth.router)
app.include_router(customer_auth.router)
app.include_router(admin_documents.router)
app.include_router(admin_catalog.router)
app.include_router(admin_purchases.router)
app.include_router(admin_reviews.router)
app.include_router(admin_analytics.router)
