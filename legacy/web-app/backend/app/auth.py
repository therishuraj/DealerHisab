from __future__ import annotations

import hashlib
import hmac
import logging
import time
from collections import defaultdict
from typing import Callable

from fastapi import Cookie, HTTPException, Request, status
from itsdangerous import BadSignature, SignatureExpired, TimestampSigner

from .config import settings

logger = logging.getLogger(__name__)

signer = TimestampSigner(settings.SECRET_KEY)

# Brute-force rate limiting: track attempts per IP
_attempts: dict[str, list[float]] = defaultdict(list)
MAX_ATTEMPTS = 10
WINDOW_SECONDS = 300  # 5 minutes


def _prune(ip: str):
    now = time.time()
    _attempts[ip] = [t for t in _attempts[ip] if now - t < WINDOW_SECONDS]


def check_rate_limit(ip: str):
    _prune(ip)
    if len(_attempts[ip]) >= MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Try again in 5 minutes.",
        )


def record_attempt(ip: str):
    _attempts[ip].append(time.time())


def clear_attempts(ip: str):
    _attempts.pop(ip, None)


def verify_password(password: str) -> bool:
    expected = settings.APP_PASSWORD.encode()
    given = password.encode()
    return hmac.compare_digest(hashlib.sha256(expected).digest(), hashlib.sha256(given).digest())


def create_session_token() -> str:
    return signer.sign("authenticated").decode()


def verify_session_token(token: str) -> bool:
    try:
        signer.unsign(token, max_age=settings.SESSION_MAX_AGE)
        return True
    except (BadSignature, SignatureExpired):
        return False


def require_auth(session: str | None = Cookie(default=None)) -> str:
    if not session or not verify_session_token(session):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Cookie"},
        )
    return session


def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"
