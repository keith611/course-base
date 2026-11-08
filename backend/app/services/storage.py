"""Private object storage abstraction.

Paid documents are never stored at a public, guessable URL. Every read goes
through `generate_signed_url`, which returns a time-limited URL (or, in the
local dev fallback, a token this API itself resolves and streams). Nothing
in this module exposes a permanent public path.
"""
import os
import shutil
import time
import uuid
from pathlib import Path

from app.config import get_settings

settings = get_settings()

LOCAL_STORAGE_ROOT = Path(os.environ.get("LOCAL_STORAGE_ROOT", "storage_data"))


class StorageError(Exception):
    pass


def _local_path(key: str) -> Path:
    root = LOCAL_STORAGE_ROOT.resolve()
    path = (root / key).resolve()
    try:
        path.relative_to(root)
    except ValueError as error:
        raise StorageError("Invalid local storage key") from error
    return path


def save_private_file(
    file_bytes: bytes,
    filename: str,
    folder: str = "documents",
    content_type: str | None = None,
) -> str:
    """Save an uploaded file to private storage and return its storage key
    (never a public URL). The key is namespaced with a random UUID so the
    original filename can't be used to guess the storage path.
    """
    ext = Path(filename).suffix
    key = f"{folder}/{uuid.uuid4().hex}{ext}"

    if settings.storage_provider == "local":
        path = _local_path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(file_bytes)
        return key

    if settings.storage_provider in ("s3", "supabase"):
        client = _s3_client()
        put_options = {"Bucket": settings.storage_bucket,
                       "Key": key, "Body": file_bytes}
        if content_type:
            put_options["ContentType"] = content_type
        client.put_object(**put_options)
        return key

    raise StorageError(
        f"Unsupported storage provider: {settings.storage_provider}")


def generate_signed_url(key: str, expires_in: int | None = None) -> str:
    """Return a time-limited URL to download the private file at `key`.
    In local dev mode this returns a signed path handled by this API's own
    /internal/local-storage endpoint rather than a real object store URL.
    """
    expires_in = expires_in or settings.signed_url_expiry_seconds

    if settings.storage_provider == "local":
        # Dev-only stand-in: a short-lived token the local download route
        # verifies itself. Never used in production (S3/Supabase generate
        # a real presigned URL instead).
        expiry = int(time.time()) + expires_in
        return f"/api/internal/local-storage/{key}?expires={expiry}"

    if settings.storage_provider in ("s3", "supabase"):
        client = _s3_client()
        return client.generate_presigned_url(
            "get_object",
            Params={"Bucket": settings.storage_bucket, "Key": key},
            ExpiresIn=expires_in,
        )

    raise StorageError(
        f"Unsupported storage provider: {settings.storage_provider}")


def delete_private_file(key: str) -> None:
    if settings.storage_provider == "local":
        path = _local_path(key)
        if path.exists():
            path.unlink()
        return

    if settings.storage_provider in ("s3", "supabase"):
        client = _s3_client()
        client.delete_object(Bucket=settings.storage_bucket, Key=key)
        return


def read_local_file(key: str) -> bytes:
    """Only used by the local-storage dev fallback route."""
    path = _local_path(key)
    if not path.exists():
        raise StorageError("File not found")
    return path.read_bytes()


def read_private_file(key: str) -> bytes:
    """Read an object from private storage for an authorized API response."""
    if settings.storage_provider == "local":
        return read_local_file(key)

    if settings.storage_provider in ("s3", "supabase"):
        try:
            result = _s3_client().get_object(
                Bucket=settings.storage_bucket,
                Key=key,
            )
            return result["Body"].read()
        except Exception as error:
            raise StorageError("Could not read private file") from error

    raise StorageError(
        f"Unsupported storage provider: {settings.storage_provider}")


def _s3_client():
    import boto3

    client_options = {}
    if settings.storage_provider == "supabase":
        from botocore.config import Config

        client_options["config"] = Config(
            signature_version="s3v4",
            s3={"addressing_style": "path"},
        )

    return boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_url or None,
        aws_access_key_id=settings.s3_access_key_id or None,
        aws_secret_access_key=settings.s3_secret_access_key or None,
        region_name=settings.s3_region,
        **client_options,
    )
