import logging
from urllib.parse import urlsplit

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

if settings.is_production:
    if (len(settings.jwt_secret) < 32
            or settings.jwt_secret == "change-this-to-a-long-random-string"):
        raise RuntimeError(
            "Production requires a unique JWT_SECRET of at least 32 characters")

    origins = settings.allowed_origins_list
    if not origins or "*" in origins:
        raise RuntimeError("Production CORS origins must be explicit HTTPS origins")
    for origin in origins:
        parsed_origin = urlsplit(origin)
        if (parsed_origin.scheme != "https" or not parsed_origin.netloc
                or parsed_origin.path not in ("", "/")
                or parsed_origin.query or parsed_origin.fragment):
            raise RuntimeError("Production CORS origins must be HTTPS origins without paths or query strings")

    storage_provider = settings.storage_provider.casefold()
    if storage_provider not in {"s3", "supabase"}:
        raise RuntimeError("Production must use configured private S3-compatible object storage")
    if not settings.storage_bucket.strip():
        raise RuntimeError("A private production STORAGE_BUCKET is required")
    if settings.s3_endpoint_url:
        parsed_storage_endpoint = urlsplit(settings.s3_endpoint_url)
        if parsed_storage_endpoint.scheme != "https" or not parsed_storage_endpoint.netloc:
            raise RuntimeError("Production object-storage endpoints must use HTTPS")
    if storage_provider == "supabase" and not all((
        settings.s3_endpoint_url,
        settings.s3_access_key_id,
        settings.s3_secret_access_key,
    )):
        raise RuntimeError("Supabase production storage requires its HTTPS endpoint and service credentials")

    for frontend_url in (settings.frontend_url, settings.frontend_base_url):
        parsed_frontend = urlsplit(frontend_url)
        if parsed_frontend.scheme != "https" or not parsed_frontend.netloc:
            raise RuntimeError("Production FRONTEND_URL and FRONTEND_BASE_URL must be valid HTTPS URLs")

    email_provider = settings.email_provider.casefold()
    if email_provider not in {"sendgrid", "smtp"}:
        raise RuntimeError("Production must use SendGrid or SMTP; console email can expose recovery links in logs")
    if email_provider == "sendgrid" and not settings.sendgrid_api_key:
        raise RuntimeError("SENDGRID_API_KEY is required for the configured production email provider")
    if email_provider == "smtp":
        if not settings.smtp_host:
            raise RuntimeError("SMTP_HOST is required for the configured production email provider")
        if settings.smtp_username and not settings.smtp_password:
            raise RuntimeError("SMTP_PASSWORD is required when SMTP_USERNAME is configured")

    polar_configured = any((
        settings.polar_access_token,
        settings.polar_product_id,
        settings.polar_webhook_secret,
    ))
    if polar_configured and not all((
        settings.polar_access_token,
        settings.polar_product_id,
        settings.polar_webhook_secret,
    )):
        raise RuntimeError("POLAR_ACCESS_TOKEN, POLAR_PRODUCT_ID, and POLAR_WEBHOOK_SECRET must be configured together")
    if polar_configured and settings.polar_server != "production":
        raise RuntimeError("Production must use POLAR_SERVER=production; sandbox checkout is not allowed")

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
    if request.url.path.startswith((
        "/api/auth",
        "/api/admin",
        "/api/orders",
        "/api/access",
    )):
        response.headers.setdefault("Cache-Control", "no-store")
        response.headers.setdefault("Pragma", "no-cache")
    if settings.is_production:
        response.headers.setdefault(
            "Strict-Transport-Security", "max-age=31536000; includeSubDomains")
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
