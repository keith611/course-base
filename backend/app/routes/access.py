import mimetypes
import time
import logging
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse, Response
from sqlalchemy import exists, select, update
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.database import get_db
from app.models import Document, DocumentAccess, DownloadLog, Order, OrderStatus
from app.schemas.document import DocumentOut
from app.schemas.order import AccessOut
from app.services.storage import StorageError, generate_signed_url, read_local_file

router = APIRouter(prefix="/api", tags=["access"])
settings = get_settings()
logger = logging.getLogger("coursebase.access")


def _get_access_or_404(token: str, db: Session) -> DocumentAccess:
    access = (
        db.query(DocumentAccess)
        .options(
            joinedload(DocumentAccess.order),
            joinedload(DocumentAccess.document).joinedload(Document.university),
                 joinedload(DocumentAccess.document).joinedload(
                     Document.category),
                 joinedload(DocumentAccess.document).joinedload(
                     Document.document_type),
                 joinedload(DocumentAccess.document).joinedload(Document.country))
        .filter(DocumentAccess.access_token == token)
        .first()
    )
    if not access:
        raise HTTPException(404, "Access link is invalid or has expired")
    if access.expires_at < datetime.utcnow():
        raise HTTPException(410, "Access link has expired")
    if not access.order or access.order.status != OrderStatus.paid.value:
        raise HTTPException(410, "Purchase access is no longer active")
    return access


@router.get("/access/{token}", response_model=AccessOut)
def get_access(token: str, db: Session = Depends(get_db)):
    access = _get_access_or_404(token, db)
    return AccessOut(
        document=DocumentOut.from_model(access.document),
        expiresAt=access.expires_at.isoformat(),
        downloadLimit=access.download_limit,
        downloadCount=access.download_count,
    )


@router.get("/access/{token}/download")
def download_document(token: str, request: Request, db: Session = Depends(get_db)):
    """Atomically reserve one download before issuing a short-lived signed URL.

    The conditional UPDATE is the concurrency guard: simultaneous requests
    cannot all pass a stale read of download_count.
    """
    access = _get_access_or_404(token, db)
    # Generate the signed URL before reserving a download. If storage signing
    # is unavailable, the customer's download allowance remains untouched.
    try:
        signed_url = generate_signed_url(access.document.private_file_path)
    except Exception as error:
        logger.error("Could not generate document download URL: %s", type(error).__name__)
        raise HTTPException(503, "Document downloads are temporarily unavailable") from error

    reserved_id = db.execute(
        update(DocumentAccess)
        .where(
            DocumentAccess.id == access.id,
            DocumentAccess.expires_at > datetime.utcnow(),
            DocumentAccess.download_count < DocumentAccess.download_limit,
            exists(
                select(1).where(
                    Order.id == DocumentAccess.order_id,
                    Order.status == OrderStatus.paid.value,
                )
            ),
        )
        .values(download_count=DocumentAccess.download_count + 1)
        .returning(DocumentAccess.id)
    ).scalar_one_or_none()

    if reserved_id is None:
        db.rollback()
        raise HTTPException(403, "Download limit reached for this purchase")

    db.add(DownloadLog(
        document_access_id=access.id,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    ))
    db.query(Document).filter(Document.id == access.document_id).update(
        {Document.download_count: Document.download_count + 1},
        synchronize_session=False,
    )
    db.commit()
    return RedirectResponse(signed_url)


@router.get("/internal/local-storage/{key:path}")
def local_storage_fallback(key: str, expires: int):
    """Dev-only stand-in for a real object store's presigned URL."""
    if settings.is_production or settings.storage_provider != "local":
        raise HTTPException(404, "Not found")
    if time.time() > expires:
        raise HTTPException(410, "This link has expired")
    try:
        content = read_local_file(key)
    except StorageError:
        raise HTTPException(404, "File not found")
    media_type = mimetypes.guess_type(key)[0] or "application/octet-stream"
    return Response(content=content, media_type=media_type,
                    headers={"Content-Disposition": "attachment"})
