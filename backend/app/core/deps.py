"""Request dependencies: authentication, role and permission guards."""
from __future__ import annotations

from typing import Callable, Optional

import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.errors import Forbidden, Unauthenticated
from app.core.security import decode_access_token
from app.models.identity import (
    ROLE_ADMIN,
    ROLE_INSTRUCTOR,
    ROLE_STAFF,
    ROLE_SUPER_ADMIN,
    Permission,
    RolePermission,
    User,
)

bearer_scheme = HTTPBearer(auto_error=False)


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()[:45]
    return (request.client.host if request.client else "unknown")[:45]


def _resolve_user(
    credentials: Optional[HTTPAuthorizationCredentials], db: Session
) -> Optional[User]:
    if credentials is None or not credentials.credentials:
        return None
    try:
        payload = decode_access_token(credentials.credentials)
    except jwt.ExpiredSignatureError:
        raise Unauthenticated("Your session has expired. Please sign in again.")
    except jwt.InvalidTokenError:
        raise Unauthenticated("Invalid session token.")
    if payload.get("typ") != "access":
        raise Unauthenticated("Invalid token type.")
    user_id = payload.get("sub")
    if not user_id:
        raise Unauthenticated("Invalid session token.")
    user = db.get(User, int(user_id))
    if user is None or user.deleted_at is not None:
        raise Unauthenticated("Account not found.")
    if not user.is_active:
        raise Forbidden("This account has been disabled.")
    return user


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    user = _resolve_user(credentials, db)
    if user is None:
        raise Unauthenticated("Authentication required.")
    return user


def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    """Guest checkout must work without a token, so this never raises for 401."""
    try:
        return _resolve_user(credentials, db)
    except (Unauthenticated, Forbidden):
        return None


def require_roles(*allowed: str) -> Callable[..., User]:
    def _guard(user: User = Depends(get_current_user)) -> User:
        if user.role_code not in allowed:
            raise Forbidden("Your role does not allow this action.")
        return user

    return _guard


require_admin = require_roles(ROLE_SUPER_ADMIN, ROLE_ADMIN)
require_staff = require_roles(ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_STAFF)

# Instructors manage the courses they own; admins manage everything.
require_course_manager = require_roles(ROLE_SUPER_ADMIN, ROLE_ADMIN, ROLE_INSTRUCTOR)


def is_platform_admin(user: User) -> bool:
    """True for the two roles that see business-wide data."""
    return user.role_code in (ROLE_SUPER_ADMIN, ROLE_ADMIN)


def user_permissions(db: Session, user: User) -> set[str]:
    if user.role_code == ROLE_SUPER_ADMIN:
        return {"*"}
    rows = db.execute(
        select(Permission.code)
        .join(RolePermission, RolePermission.permission_id == Permission.id)
        .where(RolePermission.role_id == user.role_id)
    ).scalars().all()
    return set(rows)


def require_permission(code: str) -> Callable[..., User]:
    """Every admin mutation is guarded by an explicit permission code."""

    def _guard(
        user: User = Depends(require_admin), db: Session = Depends(get_db)
    ) -> User:
        granted = user_permissions(db, user)
        if "*" in granted or code in granted:
            return user
        raise Forbidden(f"Missing permission: {code}")

    return _guard
