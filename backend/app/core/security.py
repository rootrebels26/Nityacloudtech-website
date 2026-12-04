"""Password hashing, JWT issuance, Razorpay signature checks, throttling,
and at-rest field encryption.

Rules enforced here:
* no secret is ever logged;
* every signature/token comparison is constant-time;
* the client can never mint its own payment confirmation.
"""
from __future__ import annotations

import hashlib
import hmac
import logging
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

import bcrypt
import jwt
from cryptography.fernet import Fernet, InvalidToken
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import utcnow
from app.models.identity import AuthThrottle

logger = logging.getLogger("nitya.security")

JWT_ALGORITHM = "HS256"


# ---------------------------------------------------------------- passwords
def hash_password(raw_password: str) -> str:
    """bcrypt cost 12; input truncated at bcrypt's 72-byte boundary."""
    if not raw_password or len(raw_password) < 8:
        raise ValueError("Password must be at least 8 characters long.")
    return bcrypt.hashpw(raw_password.encode("utf-8")[:72], bcrypt.gensalt(rounds=12)).decode()


def verify_password(raw_password: str, password_hash: str) -> bool:
    if not raw_password or not password_hash:
        return False
    try:
        return bcrypt.checkpw(raw_password.encode("utf-8")[:72], password_hash.encode("utf-8"))
    except (ValueError, TypeError):
        return False


# ---------------------------------------------------------------- access JWT
def create_access_token(
    user_id: int, role_code: str, extra: Optional[dict] = None
) -> Tuple[str, int]:
    """Returns (token, expires_in_seconds).

    Timestamps come from ``datetime.now(timezone.utc)`` (not ``utcnow()``),
    which is derived from the real epoch and therefore agrees with the clock
    PyJWT validates against.
    """
    expires_in = settings.ACCESS_TOKEN_MINUTES * 60
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "role": role_code,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=expires_in)).timestamp()),
        "typ": "access",
    }
    if extra:
        payload.update(extra)
    token = jwt.encode(payload, settings.SECRET_KEY, algorithm=JWT_ALGORITHM)
    return token, expires_in


def decode_access_token(token: str) -> dict:
    """Raises jwt exceptions; callers translate them into AppError."""
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[JWT_ALGORITHM])


# ---------------------------------------------------------------- ws ticket
def create_ws_ticket(user_id: int, course_id: int, ttl_seconds: int = 90) -> str:
    """Short-lived, single-purpose token for the browser WebSocket handshake.

    The access token lives in an httpOnly cookie and is therefore unreadable by
    JavaScript. This ticket carries only ``sub`` and ``course`` for 90 seconds,
    so a leaked ticket cannot be replayed against the REST API.
    """
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "course": course_id,
        "typ": "ws",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(seconds=ttl_seconds)).timestamp()),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_ws_ticket(token: str, course_id: int) -> Optional[int]:
    """Return the user id when the ticket is valid for this course, else None."""
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except jwt.InvalidTokenError:
        return None
    if payload.get("typ") != "ws" or payload.get("course") != course_id:
        return None
    try:
        return int(payload.get("sub", 0))
    except (TypeError, ValueError):
        return None


# ---------------------------------------------------------------- refresh
def generate_refresh_token() -> str:
    return secrets.token_urlsafe(48)


def hash_refresh_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def refresh_expiry() -> datetime:
    return utcnow() + timedelta(days=settings.REFRESH_TOKEN_DAYS)


# ---------------------------------------------------------------- razorpay
def razorpay_signature_is_valid(
    razorpay_order_id: str, razorpay_payment_id: str, signature: str
) -> bool:
    """HMAC-SHA256(order_id|payment_id, key_secret) — the only proof we accept."""
    if not (razorpay_order_id and razorpay_payment_id and signature):
        return False
    secret = settings.RAZORPAY_KEY_SECRET
    if not secret:
        logger.error("RAZORPAY_KEY_SECRET is not configured; refusing to verify payments")
        return False
    expected = hmac.new(
        secret.encode("utf-8"),
        f"{razorpay_order_id}|{razorpay_payment_id}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


def razorpay_webhook_is_valid(raw_body: bytes, signature: str) -> bool:
    """X-Razorpay-Signature over the raw request body."""
    secret = settings.RAZORPAY_WEBHOOK_SECRET
    if not secret or not signature:
        return False
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


# ---------------------------------------------------------------- throttling
def throttle_key(scope: str, *parts: str) -> str:
    return hashlib.sha256((scope + "|" + "|".join(parts)).encode("utf-8")).hexdigest()


def check_and_hit(
    db: Session,
    scope: str,
    key: str,
    limit: int,
    window_minutes: int,
    block_minutes: int,
) -> None:
    """Count one attempt; raise RateLimited when the bucket is exhausted.

    The counter lives in the database so it survives restarts and needs no
    Redis. Rows are keyed by a hash, never by a raw email or IP.
    """
    from app.core.errors import RateLimited

    row = db.execute(
        select(AuthThrottle).where(AuthThrottle.scope == scope, AuthThrottle.key_hash == key)
    ).scalar_one_or_none()
    now = utcnow()

    if row is None:
        db.add(AuthThrottle(scope=scope, key_hash=key, attempts=1, window_start=now))
        db.commit()
        return

    if row.blocked_until and row.blocked_until > now:
        remaining = int((row.blocked_until - now).total_seconds())
        raise RateLimited(
            "Too many attempts. Please try again later.",
            details={"retry_after_seconds": max(remaining, 1)},
        )

    if (now - row.window_start) > timedelta(minutes=window_minutes):
        row.attempts = 1
        row.window_start = now
        row.blocked_until = None
        db.commit()
        return

    row.attempts += 1
    if row.attempts >= limit:
        row.blocked_until = now + timedelta(minutes=block_minutes)
        row.attempts = 0
        row.window_start = now
        db.commit()
        raise RateLimited(
            "Too many attempts. Please try again later.",
            details={"retry_after_seconds": block_minutes * 60},
        )
    db.commit()


def clear_throttle(db: Session, scope: str, key: str) -> None:
    row = db.execute(
        select(AuthThrottle).where(AuthThrottle.scope == scope, AuthThrottle.key_hash == key)
    ).scalar_one_or_none()
    if row:
        db.delete(row)
        db.commit()


# ---------------------------------------------------------------- field crypto
def encrypt_field(plaintext: Optional[str]) -> Optional[str]:
    if not plaintext:
        return None
    return Fernet(settings.field_key()).encrypt(plaintext.encode("utf-8")).decode("utf-8")


def decrypt_field(ciphertext: Optional[str]) -> Optional[str]:
    if not ciphertext:
        return None
    try:
        return Fernet(settings.field_key()).decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except (InvalidToken, ValueError):
        logger.error("Failed to decrypt a stored field (was SECRET_KEY rotated?)")
        return None