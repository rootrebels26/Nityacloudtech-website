"""Authentication: registration, login, rotating refresh tokens, logout."""
from __future__ import annotations

from datetime import timedelta
import secrets
from typing import Optional

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db, utcnow
from app.core.deps import client_ip, get_current_user, user_permissions
from app.core.errors import AppError, Conflict, Unauthenticated, ValidationError
from app.core.security import (
    check_and_hit,
    clear_throttle,
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    refresh_expiry,
    throttle_key,
    verify_password,
)
from app.models.identity import ROLE_USER, PasswordResetToken, RefreshToken, Role, User
from app.services.email import send_password_reset_otp_email

router = APIRouter(prefix="/auth", tags=["Auth"])

REFRESH_COOKIE = "nct_refresh"
LOGIN_LIMIT = 10
LOGIN_WINDOW_MIN = 15
LOGIN_BLOCK_MIN = 15


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: Optional[str] = Field(default=None, max_length=20)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class CheckEmailRequest(BaseModel):
    email: EmailStr


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
    new_password: str = Field(min_length=8, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=token,
        max_age=settings.REFRESH_TOKEN_DAYS * 24 * 3600,
        httponly=True,
        secure=settings.is_production,
        samesite="lax",
        path="/api/v1/auth",
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(key=REFRESH_COOKIE, path="/api/v1/auth")


def _role_id(db: Session, code: str) -> int:
    role = db.execute(select(Role).where(Role.code == code)).scalar_one_or_none()
    if role is None:
        raise ValidationError("The system is not initialised (missing roles).")
    return role.id


def _issue_tokens(db: Session, user: User, request: Request) -> tuple[str, str, int]:
    access, expires_in = create_access_token(user.id, user.role_code)
    raw_refresh = generate_refresh_token()
    digest = hash_refresh_token(raw_refresh)
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=digest,
            family_id=digest[:36],
            expires_at=refresh_expiry(),
            ip=client_ip(request),
            user_agent=(request.headers.get("user-agent") or "")[:255] or None,
        )
    )
    db.commit()
    return access, raw_refresh, expires_in


def _profile(db: Session, user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role_code,
        "permissions": sorted(user_permissions(db, user)),
        "is_active": user.is_active,
        "is_email_verified": user.is_email_verified,
        "must_change_password": bool(getattr(user, "must_change_password", False)),
        "last_login_at": user.last_login_at.isoformat() + "Z" if user.last_login_at else None,
    }


@router.post("/check-email")
def check_email(
    payload: CheckEmailRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    """Check whether a student account already exists for checkout (no OTP/email sent)."""
    key = throttle_key("check_email", client_ip(request))
    check_and_hit(db, "check_email", key, limit=40, window_minutes=5, block_minutes=5)
    email = payload.email.strip().lower()
    existing = db.execute(
        select(User.id).where(User.email == email, User.deleted_at.is_(None))
    ).scalar_one_or_none()
    return {"exists": existing is not None}


@router.post("/register", status_code=201)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    email = payload.email.strip().lower()
    exists = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if exists is not None:
        raise Conflict("An account with this email already exists.")

    key = throttle_key("register", client_ip(request))
    check_and_hit(db, "register", key, limit=20, window_minutes=60, block_minutes=30)

    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        phone=(payload.phone or None),
        password_hash=hash_password(payload.password),
        role_id=_role_id(db, ROLE_USER),
        is_active=True,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Conflict("An account with this email already exists.")
    db.refresh(user)

    access, refresh, expires_in = _issue_tokens(db, user, request)
    _set_refresh_cookie(response, refresh)
    return {
        "access_token": access,
        "token_type": "bearer",
        "expires_in": expires_in,
        "user": _profile(db, user),
    }


@router.post("/login")
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> dict:
    email = payload.email.strip().lower()
    key = throttle_key("login", client_ip(request), email)
    check_and_hit(db, "login", key, LOGIN_LIMIT, LOGIN_WINDOW_MIN, LOGIN_BLOCK_MIN)

    user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if user is None or not verify_password(payload.password, user.password_hash):
        if user is not None:
            user.failed_login_count += 1
            db.commit()
        raise Unauthenticated("Email or password is incorrect.")
    if not user.is_active or user.deleted_at is not None:
        raise Unauthenticated("This account has been disabled.")

    clear_throttle(db, "login", key)
    user.failed_login_count = 0
    user.last_login_at = utcnow()
    db.commit()

    access, refresh, expires_in = _issue_tokens(db, user, request)
    _set_refresh_cookie(response, refresh)
    return {
        "access_token": access,
        "token_type": "bearer",
        "expires_in": expires_in,
        "user": _profile(db, user),
    }


@router.post("/refresh")
def refresh_session(
    request: Request, response: Response, db: Session = Depends(get_db)
) -> dict:
    raw = request.cookies.get(REFRESH_COOKIE)
    if not raw:
        raise Unauthenticated("No active session.")

    token_hash = hash_refresh_token(raw)
    row = db.execute(
        select(RefreshToken).where(RefreshToken.token_hash == token_hash)
    ).scalar_one_or_none()
    if row is None:
        _clear_refresh_cookie(response)
        raise Unauthenticated("Invalid session. Please sign in again.")

    # Reuse detection: a rotated token presented again kills the whole family.
    if row.revoked_at is not None:
        db.query(RefreshToken).filter(RefreshToken.family_id == row.family_id).update(
            {"revoked_at": utcnow()}
        )
        db.commit()
        _clear_refresh_cookie(response)
        raise Unauthenticated("Session reuse detected. Please sign in again.")

    if row.expires_at <= utcnow():
        row.revoked_at = utcnow()
        db.commit()
        _clear_refresh_cookie(response)
        raise Unauthenticated("Your session has expired. Please sign in again.")

    user = db.get(User, row.user_id)
    if user is None or not user.is_active:
        raise Unauthenticated("Account unavailable.")

    row.revoked_at = utcnow()
    new_raw = generate_refresh_token()
    new_row = RefreshToken(
        user_id=user.id,
        token_hash=hash_refresh_token(new_raw),
        family_id=row.family_id,
        expires_at=refresh_expiry(),
        ip=client_ip(request),
        user_agent=(request.headers.get("user-agent") or "")[:255] or None,
    )
    db.add(new_row)
    db.flush()
    row.replaced_by_id = new_row.id
    db.commit()

    access, expires_in = create_access_token(user.id, user.role_code)
    _set_refresh_cookie(response, new_raw)
    return {
        "access_token": access,
        "token_type": "bearer",
        "expires_in": expires_in,
        "user": _profile(db, user),
    }


@router.post("/logout")
def logout(request: Request, response: Response, db: Session = Depends(get_db)) -> dict:
    raw = request.cookies.get(REFRESH_COOKIE)
    if raw:
        row = db.execute(
            select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(raw))
        ).scalar_one_or_none()
        if row:
            db.query(RefreshToken).filter(RefreshToken.family_id == row.family_id).update(
                {"revoked_at": utcnow()}
            )
            db.commit()
    _clear_refresh_cookie(response)
    return {"success": True}


@router.get("/me")
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return _profile(db, user)


RESET_TTL_MINUTES = 5
GENERIC_FORGOT_MSG = (
    "If an account exists for that email address, a 6-digit password reset OTP has been sent."
)


@router.post("/forgot-password")
def forgot_password(
    payload: ForgotPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    """Rate-limited, non-enumerating password reset OTP request via configured SMTP."""
    ip = client_ip(request)
    email = payload.email.strip().lower()
    check_and_hit(
        db, "forgot_ip", throttle_key("forgot_ip", ip), limit=10, window_minutes=15, block_minutes=15
    )
    check_and_hit(
        db,
        "forgot_email",
        throttle_key("forgot_email", email),
        limit=5,
        window_minutes=15,
        block_minutes=15,
    )

    user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if user is None or not user.is_active or user.deleted_at is not None:
        return {"success": True, "message": GENERIC_FORGOT_MSG}

    now = utcnow()
    otp = ""
    token_hash = ""
    for _ in range(12):
        candidate = f"{secrets.randbelow(1_000_000):06d}"
        candidate_hash = hash_refresh_token(f"otp:{user.email}:{candidate}")
        collision = db.execute(
            select(PasswordResetToken.id).where(PasswordResetToken.token_hash == candidate_hash)
        ).scalar_one_or_none()
        if collision is None:
            otp = candidate
            token_hash = candidate_hash
            break
    if not otp:
        otp = f"{secrets.randbelow(1_000_000):06d}"
        token_hash = hash_refresh_token(f"otp:{user.email}:{otp}")

    email_res = send_password_reset_otp_email(user.email, user.full_name, otp)
    if not email_res.sent:
        # Never mislead the user with "OTP sent" and never invalidate previous valid OTPs on SMTP failure.
        raise AppError(
            status_code=503,
            code="email_delivery_failed",
            message="Email delivery is currently unavailable. Please try again later.",
        )

    # Invalidate any outstanding unused reset tokens for this user only after replacement delivery succeeds.
    db.query(PasswordResetToken).filter(
        PasswordResetToken.user_id == user.id,
        PasswordResetToken.used_at.is_(None),
    ).update({"used_at": now})

    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=now + timedelta(minutes=RESET_TTL_MINUTES),
            created_ip=ip,
        )
    )
    db.commit()
    return {"success": True, "message": GENERIC_FORGOT_MSG}


@router.post("/reset-password")
def reset_password(
    payload: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    """Consume a one-time OTP (or legacy token), set the new password, and revoke sessions."""
    ip = client_ip(request)
    check_and_hit(
        db, "reset_ip", throttle_key("reset_ip", ip), limit=15, window_minutes=15, block_minutes=15
    )

    otp_code = payload.otp.strip()
    token_hash = hash_refresh_token(f"otp:{str(payload.email).strip().lower()}:{otp_code}")

    now = utcnow()
    row = db.execute(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_hash)
    ).scalar_one_or_none()

    if row is None or row.used_at is not None or row.expires_at <= now:
        raise ValidationError("This OTP is invalid or has expired.")

    user = db.get(User, row.user_id)
    if user is None or not user.is_active or user.deleted_at is not None:
        raise ValidationError("This OTP is invalid or has expired.")

    user.password_hash = hash_password(payload.new_password)
    user.must_change_password = False
    user.failed_login_count = 0
    row.used_at = now
    db.query(RefreshToken).filter(
        RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None)
    ).update({"revoked_at": now})
    db.commit()
    return {"success": True, "message": "Password updated. You can now sign in."}


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Authenticated password update (also clears must_change_password)."""
    if not verify_password(payload.current_password, user.password_hash):
        raise Unauthenticated("Current password is incorrect.")
    if payload.current_password == payload.new_password:
        raise ValidationError("Choose a new password that differs from your current password.")

    now = utcnow()
    user.password_hash = hash_password(payload.new_password)
    user.must_change_password = False
    db.query(RefreshToken).filter(
        RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None)
    ).update({"revoked_at": now})
    db.commit()
    return {"success": True, "message": "Password changed successfully."}