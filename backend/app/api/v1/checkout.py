"""Guest checkout, payment verification and the Razorpay webhook.

Security contract:
* prices come from the database, never from the browser;
* access is granted only after an HMAC signature check;
* replayed webhooks and replayed payments are idempotent;
* WhatsApp links are returned only to the caller that completed the payment.
"""
from __future__ import annotations

import json
from typing import List, Optional

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db, utcnow
from app.core.deps import client_ip, get_current_user, get_optional_user
from app.core.errors import PaymentNotVerified, ValidationError
from app.core.security import check_and_hit, decrypt_field, razorpay_webhook_is_valid, throttle_key
from app.models.commerce import (
    Enrollment,
    Order,
    Payment,
    WebhookEvent,
    WhatsAppAccess,
)
from app.models.identity import User
from app.services.billing import (
    complete_free_order,
    create_pending_order,
    create_razorpay_order,
    fulfil_order,
)

router = APIRouter(tags=["Checkout"])


class GuestInfo(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(min_length=6, max_length=20)
    college: Optional[str] = Field(default=None, max_length=160)


class OrderCreateRequest(BaseModel):
    course_slugs: List[str] = Field(default_factory=list)
    # Optional disambiguator: the legacy data reuses some slugs across types
    course_type: Optional[str] = Field(default=None, pattern="^(live|recorded|workshop)$")
    plan_slug: Optional[str] = None
    coupon_code: Optional[str] = Field(default=None, max_length=40)
    customer: Optional[GuestInfo] = None


class VerifyRequest(BaseModel):
    order_ref: str = Field(min_length=4, max_length=24)
    razorpay_order_id: str = Field(min_length=4, max_length=64)
    razorpay_payment_id: str = Field(min_length=4, max_length=64)
    razorpay_signature: str = Field(min_length=16, max_length=128)


class PlanCouponPreviewRequest(BaseModel):
    plan_slug: Optional[str] = Field(default=None, max_length=80)
    course_slug: Optional[str] = Field(default=None, max_length=120)
    course_type: Optional[str] = Field(default=None, pattern="^(live|recorded|workshop)$")
    coupon_code: str = Field(min_length=1, max_length=40)


@router.post("/orders/preview-coupon")
def preview_plan_coupon(
    payload: PlanCouponPreviewRequest,
    request: Request,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    """Validate a coupon against a subscription plan or course using server-side pricing."""
    from decimal import Decimal
    from app.models.billing import SubscriptionPlan
    from app.services.billing import _validate_coupon, money, price_courses

    check_and_hit(
        db,
        "coupon_preview",
        throttle_key("coupon_preview", client_ip(request)),
        limit=25,
        window_minutes=1,
        block_minutes=2,
    )

    if payload.plan_slug:
        plan = db.execute(
            select(SubscriptionPlan).where(
                SubscriptionPlan.slug == payload.plan_slug.strip(),
                SubscriptionPlan.status == "active",
            )
        ).scalar_one_or_none()
        if plan is None:
            raise ValidationError("Selected plan was not found.")
        subtotal = money(Decimal(plan.effective_price))
        coupon, discount = _validate_coupon(
            db,
            payload.coupon_code,
            subtotal,
            [],
            plan_id=plan.id,
            plan_product_codes=plan.product_codes,
            user_id=user.id if user else None,
        )
    elif payload.course_slug:
        ref = (
            f"{payload.course_type}:{payload.course_slug.strip()}"
            if payload.course_type
            else payload.course_slug.strip()
        )
        courses, subtotal, _ = price_courses(db, [ref])
        coupon, discount = _validate_coupon(
            db,
            payload.coupon_code,
            subtotal,
            [c.id for c in courses],
            user_id=user.id if user else None,
        )
    else:
        raise ValidationError("Specify a plan or course to validate this coupon.")

    final_total = max(Decimal("0"), subtotal - discount)
    return {
        "valid": True,
        "code": coupon.code if coupon else payload.coupon_code.strip().upper(),
        "original_price": float(subtotal),
        "discount": float(discount),
        "final_price": float(final_total),
    }


def _whatsapp_links(db: Session, order_id: int) -> list[dict]:
    rows = db.execute(
        select(WhatsAppAccess)
        .join(Enrollment, Enrollment.id == WhatsAppAccess.enrollment_id)
        .where(Enrollment.order_id == order_id, WhatsAppAccess.revoked_at.is_(None))
    ).scalars().all()
    links = []
    for row in rows:
        url = decrypt_field(row.link_ciphertext)
        if url and settings.WHATSAPP_ACCESS_ENABLED:
            links.append({"course_id": row.course_id, "url": url})
    return links


@router.post("/orders", status_code=201)
def create_order(
    payload: OrderCreateRequest,
    request: Request,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    check_and_hit(
        db,
        "order_create",
        throttle_key("order_create", client_ip(request)),
        limit=20,
        window_minutes=1,
        block_minutes=2,
    )
    if not payload.course_slugs and not payload.plan_slug:
        raise ValidationError("Select a course or a plan to continue.")
    if payload.plan_slug and user is None:
        raise ValidationError(
            "Please sign in to purchase a plan.", details={"field": "plan_slug"}
        )

    order = create_pending_order(
        db,
        course_slugs=[
            f"{payload.course_type}:{slug}" if payload.course_type else slug
            for slug in payload.course_slugs
        ],
        plan_slug=payload.plan_slug,
        coupon_code=payload.coupon_code,
        user=user,
        guest=payload.customer.model_dump() if payload.customer else None,
    )

    if order.total_inr <= 0:
        return {
            "order_ref": order.order_ref,
            "free_checkout": True,
            "razorpay_order_id": None,
            "amount": 0,
            "currency": "INR",
            "key_id": None,
            "items": [
                {"title": item.title_snapshot, "amount": float(item.line_total_inr)}
                for item in order.items
            ],
            "discount": float(order.discount_inr),
        }

    gateway = create_razorpay_order(
        order.total_inr,
        receipt=order.order_ref,
        notes={"order_ref": order.order_ref, "source": order.source},
    )

    payment = db.execute(
        select(Payment).where(Payment.order_id == order.id).order_by(Payment.id.desc())
    ).scalars().first()
    if payment is None:
        raise PaymentNotVerified("Order could not be prepared for payment.")
    payment.razorpay_order_id = gateway["id"]
    payment.amount_inr = order.total_inr
    db.commit()

    return {
        "order_ref": order.order_ref,
        "razorpay_order_id": gateway["id"],
        "amount": int(round(float(order.total_inr) * 100)),
        "currency": "INR",
        "key_id": settings.RAZORPAY_KEY_ID,
        "items": [
            {"title": item.title_snapshot, "amount": float(item.line_total_inr)}
            for item in order.items
        ],
        "discount": float(order.discount_inr),
    }


@router.post("/payments/verify")
def verify_payment(
    payload: VerifyRequest,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    """Verify the signature and grant access exactly once."""
    order = fulfil_order(
        db,
        order_ref=payload.order_ref,
        razorpay_payment_id=payload.razorpay_payment_id,
        razorpay_signature=payload.razorpay_signature,
        razorpay_order_id=payload.razorpay_order_id,
    )
    if user is not None and order.user_id not in (None, user.id):
        raise ValidationError("This order belongs to a different account.")

    return {
        "success": True,
        "order_ref": order.order_ref,
        "status": order.status,
        "total": float(order.total_inr),
        "paid_at": order.paid_at.isoformat() + "Z" if order.paid_at else None,
        "requires_activation": order.user_id is None,
        "account_linking_status": order.account_linking_status,
        "confirmation_email_sent": order.confirmation_email_sent_at is not None,
        "whatsapp_links": _whatsapp_links(db, order.id),
        "enrolled_courses": [
            {"slug": enrollment.course.slug, "title": enrollment.course.title}
            for enrollment in db.execute(
                select(Enrollment).where(Enrollment.order_id == order.id)
            ).scalars().all()
            if enrollment.course is not None
        ],
    }


@router.post("/orders/{order_ref}/complete-free")
def complete_free_coupon_order(
    order_ref: str,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    """Explicit 100%-coupon free-order completion (no fake Razorpay payment record)."""
    order = complete_free_order(db, order_ref=order_ref, user=user)
    return {
        "success": True,
        "order_ref": order.order_ref,
        "status": order.status,
        "source": order.source,
        "total": float(order.total_inr),
        "paid_at": order.paid_at.isoformat() + "Z" if order.paid_at else None,
        "requires_activation": order.user_id is None,
        "account_linking_status": order.account_linking_status,
        "confirmation_email_sent": order.confirmation_email_sent_at is not None,
        "whatsapp_links": _whatsapp_links(db, order.id),
    }


@router.post("/orders/{order_ref}/resend-confirmation")
def resend_order_confirmation(
    order_ref: str,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Safely retry sending the post-payment confirmation email for a paid order."""
    from app.models.commerce import ORDER_PAID
    from app.services.billing import send_order_confirmation_email

    check_and_hit(
        db,
        "order_resend_conf",
        throttle_key("order_resend_conf", client_ip(request), str(user.id)),
        limit=5,
        window_minutes=5,
        block_minutes=5,
    )
    order = db.execute(select(Order).where(Order.order_ref == order_ref)).scalar_one_or_none()
    if order is None or order.user_id != user.id:
        raise ValidationError("Order not found for your account.")
    if order.status != ORDER_PAID:
        raise ValidationError("Confirmation email is only available after payment is verified.")
    sent = send_order_confirmation_email(db, order, force=True)
    return {
        "sent": sent,
        "order_ref": order.order_ref,
        "error": None if sent else (order.confirmation_email_error or "smtp_error"),
    }


@router.get("/orders/{order_ref}")
def order_status(order_ref: str, db: Session = Depends(get_db)) -> dict:
    """Status only. Never releases entitlements or group links."""
    order = db.execute(select(Order).where(Order.order_ref == order_ref)).scalar_one_or_none()
    if order is None:
        # Do not confirm whether a reference exists
        return {"found": False}
    return {
        "found": True,
        "order_ref": order.order_ref,
        "status": order.status,
        "total": float(order.total_inr),
        "currency": order.currency,
        "created_at": order.created_at.isoformat() + "Z",
        "paid_at": order.paid_at.isoformat() + "Z" if order.paid_at else None,
        "items": [{"title": item.title_snapshot, "amount": float(item.line_total_inr)} for item in order.items],
    }


@router.post("/webhooks/razorpay")
async def razorpay_webhook(request: Request, db: Session = Depends(get_db)) -> dict:
    """Raw-body HMAC verification, then exactly-once fulfilment.

    Both branches return 200 for duplicates so Razorpay stops retrying; a bad
    signature returns 400 and is still recorded for forensics.
    """
    raw_body = await request.body()
    signature = request.headers.get("x-razorpay-signature", "")
    signature_valid = razorpay_webhook_is_valid(raw_body, signature)

    try:
        payload = json.loads(raw_body or b"{}")
    except json.JSONDecodeError:
        return {"status": "ignored", "reason": "invalid_json"}

    event_type = str(payload.get("event", "unknown"))
    event_id = str(
        payload.get("id")
        or payload.get("payload", {}).get("payment", {}).get("entity", {}).get("id")
        or f"{event_type}:{hashlib_sha(raw_body)}"
    )

    existing = db.execute(
        select(WebhookEvent).where(WebhookEvent.event_id == event_id)
    ).scalar_one_or_none()
    if existing is not None:
        return {"status": "ignored", "reason": "duplicate", "event_id": event_id}

    event = WebhookEvent(
        provider="razorpay",
        event_id=event_id,
        event_type=event_type,
        payload=payload,
        signature_valid=signature_valid,
    )
    db.add(event)
    db.commit()

    if not signature_valid:
        return {"status": "rejected", "reason": "signature_mismatch"}

    if event_type in ("payment.captured", "order.paid"):
        payment_entity = payload.get("payload", {}).get("payment", {}).get("entity", {}) or {}
        order_entity = payload.get("payload", {}).get("order", {}).get("entity", {}) or {}
        entity = payment_entity or order_entity
        notes = payment_entity.get("notes") or order_entity.get("notes") or {}
        order_ref = notes.get("order_ref")
        gateway_order_id = payment_entity.get("order_id") or order_entity.get("id")
        payment_id = (
            payment_entity.get("id")
            or (f"order_paid_{gateway_order_id}" if event_type == "order.paid" and gateway_order_id else None)
        )

        if order_ref and payment_id:
            payment = db.execute(
                select(Payment).where(Payment.razorpay_order_id == gateway_order_id)
            ).scalar_one_or_none()
            if payment is not None:
                # Signature already proven by the webhook secret; record it as verified.
                try:
                    _fulfil_from_webhook(db, order_ref, payment_id, gateway_order_id, entity)
                except Exception as exc:  # noqa: BLE001
                    event.processing_error = str(exc)[:500]
                    db.commit()
                    return {"status": "error", "event_id": event_id}
                event.processed_at = utcnow()
                db.commit()
    elif event_type == "payment.failed":
        payment_entity = payload.get("payload", {}).get("payment", {}).get("entity", {}) or {}
        gateway_order_id = payment_entity.get("order_id")
        if gateway_order_id:
            payment = db.execute(
                select(Payment).where(Payment.razorpay_order_id == gateway_order_id)
            ).scalar_one_or_none()
            if payment is not None and payment.status != "captured":
                payment.status = "failed"
                order_row = db.get(Order, payment.order_id)
                if order_row is not None and order_row.status == "pending":
                    order_row.status = "failed"
                event.processed_at = utcnow()
                db.commit()

    return {"status": "ok", "event_id": event_id}


def _fulfil_from_webhook(
    db: Session, order_ref: str, payment_id: str, gateway_order_id: str, entity: dict
) -> None:
    from app.models.commerce import ORDER_PAID
    from app.services.billing import (
        _grant_course_entitlements,
        _grant_plan_entitlement,
        _issue_invoice,
        _mark_coupon_used,
    )

    order = db.execute(select(Order).where(Order.order_ref == order_ref)).scalar_one_or_none()
    if order is None or order.status == ORDER_PAID:
        return

    payment = db.execute(
        select(Payment).where(Payment.razorpay_order_id == gateway_order_id)
    ).scalar_one_or_none()
    if payment is None:
        return

    paid_paise = entity.get("amount")
    expected_paise = int(round(float(order.total_inr) * 100))
    if paid_paise is not None and int(paid_paise) < expected_paise:
        raise ValueError(f"Webhook amount mismatch: got {paid_paise}, expected {expected_paise}")

    payment.razorpay_payment_id = payment_id
    payment.status = "captured"
    payment.method = entity.get("method")
    payment.verified_at = utcnow()
    order.status = ORDER_PAID
    order.paid_at = utcnow()
    db.flush()

    _grant_course_entitlements(db, order)
    _grant_plan_entitlement(db, order)
    _issue_invoice(db, order)
    _mark_coupon_used(db, order)
    db.commit()
    if order.user_id is not None:
        from app.services.billing import send_order_confirmation_email

        send_order_confirmation_email(db, order)
    elif order.guest_customer_id is not None:
        from app.services.guest_activation import issue_guest_activation

        issue_guest_activation(db, order, send_mail=True)


class ActivateGuestRequest(BaseModel):
    token: str = Field(min_length=16, max_length=256)
    password: str = Field(min_length=8, max_length=128)
    full_name: Optional[str] = Field(default=None, max_length=120)


class LinkExistingRequest(BaseModel):
    token: str = Field(min_length=16, max_length=256)
    password: Optional[str] = Field(default=None, min_length=1, max_length=128)


class ResendActivationRequest(BaseModel):
    email: EmailStr
    order_ref: str = Field(min_length=4, max_length=24)


@router.get("/guest-checkout/activation-info")
def guest_activation_info(token: str, db: Session = Depends(get_db)) -> dict:
    from app.services.guest_activation import get_activation_info

    return get_activation_info(db, token)


@router.post("/guest-checkout/activate")
def guest_activate_account(
    payload: ActivateGuestRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    from app.services.guest_activation import activate_new_guest_account

    check_and_hit(
        db,
        "guest_activate",
        throttle_key("guest_activate", client_ip(request)),
        limit=15,
        window_minutes=5,
        block_minutes=10,
    )
    return activate_new_guest_account(
        db, payload.token, payload.password, full_name=payload.full_name
    )


@router.post("/guest-checkout/link-existing")
def guest_link_existing(
    payload: LinkExistingRequest,
    request: Request,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    from app.services.guest_activation import link_existing_account

    check_and_hit(
        db,
        "guest_link",
        throttle_key("guest_link", client_ip(request)),
        limit=15,
        window_minutes=5,
        block_minutes=10,
    )
    return link_existing_account(
        db,
        payload.token,
        authenticated_user=user,
        password=payload.password,
    )


@router.post("/guest-checkout/resend-activation")
def guest_resend_activation(
    payload: ResendActivationRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> dict:
    from app.services.guest_activation import resend_guest_activation

    check_and_hit(
        db,
        "guest_resend",
        throttle_key("guest_resend", client_ip(request), str(payload.email).lower()),
        limit=5,
        window_minutes=5,
        block_minutes=10,
    )
    return resend_guest_activation(
        db, email=str(payload.email), order_ref=payload.order_ref
    )


def hashlib_sha(body: bytes) -> str:
    import hashlib

    return hashlib.sha256(body).hexdigest()