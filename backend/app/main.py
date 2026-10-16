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
    admin_reviews,
    customer_auth,
    orders,
    payments,
    public,
    reviews,
    reviews,
)

logging.basicConfig(level=logging.INFO)
settings = get_settings()

app = FastAPI(
    title="Coursebase API",
    description="Backend for the Coursebase academic document marketplace.",
    version="0.1.0",
)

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


@app.get("/api/health")
def health():
    return {"status": "ok", "environment": settings.environment, "devMode": settings.dev_mode}


app.include_router(public.router)
app.include_router(reviews.router)
app.include_router(reviews.router)
app.include_router(orders.router)
app.include_router(payments.router)
app.include_router(access.router)
app.include_router(admin_auth.router)
app.include_router(customer_auth.router)
app.include_router(admin_documents.router)
app.include_router(admin_catalog.router)
app.include_router(admin_purchases.router)
app.include_router(admin_reviews.router)
app.include_router(admin_reviews.router)
app.include_router(admin_analytics.router)
