from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request, Response, status
from pydantic import BaseModel

from ..auth import (
    check_rate_limit,
    clear_attempts,
    create_session_token,
    get_client_ip,
    record_attempt,
    verify_password,
)
from ..config import settings

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginRequest(BaseModel):
    password: str


@router.post("/login")
async def login(body: LoginRequest, request: Request, response: Response):
    ip = get_client_ip(request)
    check_rate_limit(ip)

    if not verify_password(body.password):
        record_attempt(ip)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid password")

    clear_attempts(ip)
    token = create_session_token()
    response.set_cookie(
        key="session",
        value=token,
        httponly=True,
        samesite="lax",
        max_age=settings.SESSION_MAX_AGE,
        secure=False,  # Set True behind HTTPS proxy
    )
    return {"message": "Logged in"}


@router.post("/logout")
async def logout(response: Response):
    response.delete_cookie("session")
    return {"message": "Logged out"}


@router.get("/status")
async def auth_status(request: Request):
    from ..auth import verify_session_token
    session = request.cookies.get("session")
    return {"authenticated": bool(session and verify_session_token(session))}
