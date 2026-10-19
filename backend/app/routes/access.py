import mimetypes
import time
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import RedirectResponse, Response
from sqlalchemy.orm import Session, joinedload

from app.config import get_settings
from app.database import get_db
from app.models import Document, DocumentAccess, DownloadLog
from app.schemas.document import DocumentOut
from app.schemas.order import AccessOut
from app.services.storage import StorageError, generate_signed_url, read_local_file

router = APIRouter(prefix="/api", tags=["access"])
settings = get_settings()


def _get_access_or_404(token: str, db: Session) -> DocumentAccess:
    access = (
        db.query(DocumentAccess)
        .options(joinedload(DocumentAccess.document).joinedload(Document.university),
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
    """Generates a fresh short-lived signed URL for each download and
    redirects to it, so the storage key is never exposed as a permanent
    link. Enforces the per-access download limit and logs every download.
    """
    access = _get_access_or_404(token, db)
    if access.download_count >= access.download_limit:
        raise HTTPException(403, "Download limit reached for this purchase")

    access.download_count += 1
    db.add(DownloadLog(
        document_access_id=access.id,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    ))
    access.document.download_count += 1
    db.commit()

    signed_url = generate_signed_url(access.document.private_file_path)
    return RedirectResponse(signed_url)


@router.get("/internal/local-storage/{key:path}")
def local_storage_fallback(key: str, expires: int):
    """Dev-only stand-in for a real object store's presigned URL. Only
    active when STORAGE_PROVIDER=local. Never used in production — S3 and
    Supabase Storage generate their own presigned URLs directly.
    """
    if settings.is_production or settings.storage_provider != "local":
        raise HTTPException(404, "Not found")
    if time.time() > expires:
        raise HTTPException(410, "This link has expired")
    try:
        content = read_local_file(key)
    except StorageError:
        raise HTTPException(404, "File not found")
    media_type = mimetypes.guess_type(key)[0] or "application/octet-stream"
    return Response(content=content, media_type=media_type)
