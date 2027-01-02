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

if settings.is_production:
    if (len(settings.jwt_secret) < 32
            or settings.jwt_secret == "change-this-to-a-long-random-string"):
        raise RuntimeError(
            "Production requires a unique JWT_SECRET of at least 32 characters")

    origins = settings.allowed_origins_list
    if not origins or "*" in origins or any(not origin.startswith("https://") for origin in origins):
        raise RuntimeError("Production CORS origins must be explicit HTTPS origins; wildcard and HTTP origins are forbidden")

    if settings.storage_provider.casefold() == "local":
        raise RuntimeError("Production must use private object storage; local file storage is not allowed")

    if not settings.frontend_url.startswith("https://") or not settings.frontend_base_url.startswith("https://"):
        raise RuntimeError("Production FRONTEND_URL and FRONTEND_BASE_URL must be HTTPS URLs")

    if settings.email_provider.casefold() == "console":
        raise RuntimeError("Production must use a configured email provider; console email can expose recovery links in logs")

    if settings.polar_access_token and not settings.polar_webhook_secret:
        raise RuntimeError("POLAR_WEBHOOK_SECRET is required when Polar checkout is configured")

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
