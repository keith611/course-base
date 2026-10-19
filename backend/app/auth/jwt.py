from datetime import datetime, timedelta, timezone

import jwt
from jwt import PyJWTError

from app.config import get_settings

settings = get_settings()


def create_access_token(
    subject: str,
    extra_claims: dict | None = None,
    token_type: str = "admin_access",
) -> str:
    expire = datetime.now(timezone.utc) + \
        timedelta(minutes=settings.jwt_expire_minutes)
    payload = {"sub": subject, "exp": expire, "type": token_type}
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str, expected_type: str = "admin_access") -> dict | None:
    try:
        payload = jwt.decode(token, settings.jwt_secret,
                             algorithms=[settings.jwt_algorithm])
        if payload.get("type") != expected_type:
            return None
        return payload
    except PyJWTError:
        return None
