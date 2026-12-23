"""Post-purchase guest account activation & existing-account linking."""
from __future__ import annotations

import hashlib
import logging
import secrets
from datetime import timedelta
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import utcnow
from app.core.errors import Conflict, Forbidden, NotFound, RateLimited, ValidationError
from app.core.security import hash_password, verify_password
from app.models.catalog import Course
from app.models.commerce import (
    ORDER_PAID,
    Enrollment,
    GuestActivationToken,
    GuestCustomer,
    Invoice,
    Order,
)
from app.models.identity import ROLE_USER, Role, User
from app.models.lms import StudentNotification
from app.services.email import send_guest_activation_email, send_guest_existing_link_email

logger = logging.getLogger("nitya.guest_activation")

TOKEN_TTL_HOURS = 24
RESEND_COOLDOWN_SECONDS = 60


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def _mask_email(email: str) -> str:
    local, _, domain = email.partition("@")
    if not local or not domain:
        return "***"
    prefix = local[:2] if len(local) > 2 else local[:1]
    return f"{prefix}***@{domain}"


def issue_guest_activation(
    db: Session, order: Order, *, send_mail: bool = True
) -> Optional[dict]:
    """Create a single-use activation/linking token for a paid guest order and send email."""
    if order.user_id is not None or order.guest_customer_id is None:
        return None
    guest = db.get(GuestCustomer, order.guest_customer_id)
    if guest is None or not guest.email:
        return None

    email = guest.email.strip().lower()
    existing_user = db.execute(
        select(User).where(User.email == email, User.deleted_at.is_(None))
    ).scalar_one_or_none()

    purpose = "link_existing" if existing_user is not None else "activate_new"
    order.account_linking_status = (
        "pending_existing_link" if existing_user is not None else "pending_activation"
    )

    raw_token = secrets.token_urlsafe(32)
    token_row = GuestActivationToken(
        order_id=order.id,
        guest_customer_id=guest.id,
        email=email,
        token_hash=_hash_token(raw_token),
        purpose=purpose,
        expires_at=utcnow() + timedelta(hours=TOKEN_TTL_HOURS),
    )
    db.add(token_row)
    db.commit()

    activation_url = f"{settings.FRONTEND_URL.rstrip('/')}/checkout/activate?token={raw_token}"
    course_titles = [item.title_snapshot for item in order.items if item.item_type == "course"]
    course_label = ", ".join(course_titles) if course_titles else "your Nitya CloudTech course"

    email_sent = False
    if send_mail:
        try:
            if purpose == "link_existing":
                res = send_guest_existing_link_email(
                    email,
                    existing_user.full_name or guest.full_name,
                    order.order_ref,
                    course_label,
                    activation_url,
                )
            else:
                res = send_guest_activation_email(
                    email,
                    guest.full_name,
                    order.order_ref,
                    course_label,
                    activation_url,
                )
            email_sent = bool(res.sent)
        except Exception as exc:  # noqa: BLE001
            logger.warning("Guest activation email failed (%s)", exc.__class__.__name__)
            email_sent = False

    return {
        "purpose": purpose,
        "email_sent": email_sent,
        "masked_email": _mask_email(email),
    }


def _load_valid_token(db: Session, raw_token: str) -> tuple[GuestActivationToken, Order]:
    if not raw_token or len(raw_token.strip()) < 16:
        raise ValidationError("Invalid activation link.")
    token_hash = _hash_token(raw_token.strip())
    tok = db.execute(
        select(GuestActivationToken).where(GuestActivationToken.token_hash == token_hash)
    ).scalar_one_or_none()
    if tok is None:
        raise NotFound("Activation link was not found or is invalid.")
    if tok.used_at is not None:
        raise ValidationError("This activation link has already been used.")
    if tok.expires_at < utcnow():
        raise ValidationError("This activation link has expired. Please request a new one.")

    order = db.get(Order, tok.order_id)
    if order is None or order.status != ORDER_PAID:
        raise ValidationError("The associated order is not eligible for activation.")
    return tok, order


def get_activation_info(db: Session, raw_token: str) -> dict:
    tok, order = _load_valid_token(db, raw_token)
    return {
        "valid": True,
        "purpose": tok.purpose,
        "order_ref": order.order_ref,
        "masked_email": _mask_email(tok.email),
        "courses": [
            item.title_snapshot for item in order.items if item.item_type == "course"
        ],
    }


def _link_order_and_entitlements(db: Session, order: Order, user: User) -> None:
    """Attach paid guest orders, enrollments, and invoices to the verified user."""
    orders_to_link = [order]
    if order.guest_customer_id is not None:
        extra = db.execute(
            select(Order).where(
                Order.guest_customer_id == order.guest_customer_id,
                Order.status == ORDER_PAID,
                Order.user_id.is_(None),
                Order.id != order.id,
            )
        ).scalars().all()
        orders_to_link.extend(extra)

    for ord_row in orders_to_link:
        ord_row.user_id = user.id
        ord_row.account_linking_status = "linked"

        enrollments = db.execute(
            select(Enrollment).where(Enrollment.order_id == ord_row.id)
        ).scalars().all()
        for enr in enrollments:
            if enr.user_id is None:
                enr.user_id = user.id
            course_obj = db.get(Course, enr.course_id)
            if course_obj is not None:
                db.add(
                    StudentNotification(
                        user_id=user.id,
                        kind="course",
                        title=f"Course unlocked: {course_obj.title}"[:160],
                        body=f"Your purchase ({ord_row.order_ref}) is now linked to your account.",
                        link_url=f"/dashboard/courses/{course_obj.slug}",
                    )
                )

        invoices = db.execute(
            select(Invoice).where(Invoice.order_id == ord_row.id, Invoice.user_id.is_(None))
        ).scalars().all()
        for inv in invoices:
            inv.user_id = user.id


def activate_new_guest_account(
    db: Session, raw_token: str, password: str, full_name: Optional[str] = None
) -> dict:
    if not password or len(password) < 8:
        raise ValidationError("Password must be at least 8 characters.")
    tok, order = _load_valid_token(db, raw_token)
    if tok.purpose != "activate_new":
        raise ValidationError("This link is for linking an existing account. Please sign in to link.")

    existing = db.execute(
        select(User).where(User.email == tok.email, User.deleted_at.is_(None))
    ).scalar_one_or_none()
    if existing is not None:
        raise Conflict("An account with this email already exists. Please sign in to link your purchase.")

    role = db.execute(select(Role).where(Role.code == ROLE_USER)).scalar_one_or_none()
    if role is None:
        role = Role(code=ROLE_USER, name="Student")
        db.add(role)
        db.flush()

    guest = db.get(GuestCustomer, tok.guest_customer_id) if tok.guest_customer_id else None
    resolved_name = (
        (full_name or "").strip()
        or (guest.full_name if guest else "")
        or tok.email.split("@")[0]
    )[:120]

    now = utcnow()
    user = User(
        email=tok.email,
        full_name=resolved_name,
        phone=guest.phone if guest else None,
        password_hash=hash_password(password),
        role_id=role.id,
        is_active=True,
        is_email_verified=True,
        email_verified_at=now,
    )
    db.add(user)
    db.flush()

    tok.used_at = now
    _link_order_and_entitlements(db, order, user)
    db.commit()

    return {
        "success": True,
        "email": user.email,
        "order_ref": order.order_ref,
        "account_linking_status": order.account_linking_status,
    }


def link_existing_account(
    db: Session,
    raw_token: str,
    *,
    authenticated_user: Optional[User] = None,
    password: Optional[str] = None,
) -> dict:
    tok, order = _load_valid_token(db, raw_token)
    if tok.purpose != "link_existing":
        raise ValidationError("This token is for new account activation.")

    existing = db.execute(
        select(User).where(User.email == tok.email, User.deleted_at.is_(None))
    ).scalar_one_or_none()
    if existing is None or not existing.is_active:
        raise NotFound("Matching active account was not found.")

    if authenticated_user is not None:
        if authenticated_user.id != existing.id:
            raise Forbidden("This purchase belongs to a different account.")
    elif password:
        if not verify_password(password, existing.password_hash):
            raise ValidationError("Incorrect password for this account.")
    else:
        raise ValidationError("Please sign in or enter your account password to link this purchase.")

    tok.used_at = utcnow()
    _link_order_and_entitlements(db, order, existing)
    db.commit()

    return {
        "success": True,
        "email": existing.email,
        "order_ref": order.order_ref,
        "account_linking_status": order.account_linking_status,
    }


def resend_guest_activation(db: Session, *, email: str, order_ref: str) -> dict:
    clean_email = email.strip().lower()
    clean_ref = order_ref.strip()
    generic_msg = (
        "If a verified guest purchase matches that email and order reference, "
        "a new activation link has been sent."
    )

    order = db.execute(select(Order).where(Order.order_ref == clean_ref)).scalar_one_or_none()
    if order is None or order.status != ORDER_PAID or order.user_id is not None:
        return {"sent": True, "message": generic_msg}

    guest = (
        db.get(GuestCustomer, order.guest_customer_id)
        if order.guest_customer_id is not None
        else None
    )
    if guest is None or guest.email.strip().lower() != clean_email:
        return {"sent": True, "message": generic_msg}

    latest = db.execute(
        select(GuestActivationToken)
        .where(GuestActivationToken.order_id == order.id)
        .order_by(GuestActivationToken.id.desc())
    ).scalars().first()
    if latest is not None and (utcnow() - latest.created_at).total_seconds() < RESEND_COOLDOWN_SECONDS:
        raise RateLimited("Please wait 60 seconds before requesting another activation email.")

    # Invalidate prior unused tokens for this order
    unused = db.execute(
        select(GuestActivationToken).where(
            GuestActivationToken.order_id == order.id,
            GuestActivationToken.used_at.is_(None),
        )
    ).scalars().all()
    now = utcnow()
    for t in unused:
        t.used_at = now
    db.flush()

    issue_guest_activation(db, order, send_mail=True)
    return {"sent": True, "message": generic_msg}
