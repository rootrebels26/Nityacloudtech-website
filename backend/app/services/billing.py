"""Billing: the single authority for prices, orders and fulfilment.

Nothing here trusts the browser. The client may name what it wants to buy;
the server decides what it costs and whether it was paid.
"""
from __future__ import annotations

import logging
import secrets
from datetime import datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal
from typing import Optional, Sequence

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.errors import Conflict, NotFound, PaymentNotVerified, ProviderUnavailable, ValidationError
from app.models.billing import PRODUCT_COMBO, Subscription, SubscriptionPlan
from app.models.catalog import Course
from app.models.commerce import (
    ORDER_PAID,
    Enrollment,
    GuestCustomer,
    Invoice,
    Order,
    OrderItem,
    Payment,
    WhatsAppAccess,
)
from app.models.content import Coupon, CouponRedemption
from app.models.identity import ROLE_ADMIN, ROLE_SUPER_ADMIN, Role, User
from app.models.lms import StudentNotification
from app.core.security import encrypt_field
from app.services.periods import add_calendar_months, business_now

logger = logging.getLogger("nitya.billing")

TWO_PLACES = Decimal("0.01")


def money(value) -> Decimal:
    return Decimal(str(value)).quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


# --------------------------------------------------------------------- refs
def generate_order_ref() -> str:
    """Human-friendly reference the customer can quote to support."""
    stamp = business_now().strftime("%Y%m%d")
    suffix = secrets.token_hex(3).upper()
    return f"NCT-{stamp}-{suffix}"


def generate_invoice_no(sequence: int) -> str:
    """FY-based invoice number, e.g. NCT/2026-27/000123."""
    now = business_now()
    fy_start = now.year if now.month >= 4 else now.year - 1
    return f"NCT/{fy_start}-{str(fy_start + 1)[-2:]}/{sequence:06d}"


# --------------------------------------------------------------------- coupons
def _validate_coupon(
    db: Session,
    code: str,
    subtotal: Decimal,
    course_ids: Sequence[int],
    *,
    plan_id: Optional[int] = None,
    plan_product_codes: Sequence[str] = (),
    user_id: Optional[int] = None,
    guest_email: Optional[str] = None,
) -> tuple[Optional[Coupon], Decimal]:
    coupon = db.execute(
        select(Coupon).where(Coupon.code == code.strip().upper(), Coupon.is_active.is_(True))
    ).scalar_one_or_none()
    if coupon is None:
        raise ValidationError("This coupon code is not valid.", details={"field": "coupon_code"})

    now = utcnow()
    if coupon.starts_at and coupon.starts_at > now:
        raise ValidationError("This coupon is not active yet.")
    if coupon.ends_at and coupon.ends_at < now:
        raise ValidationError("This coupon has expired.")
    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        raise ValidationError("This coupon has reached its usage limit.")
    if coupon.eligible_user_ids_json:
        if user_id is None or user_id not in coupon.eligible_user_ids_json:
            raise ValidationError("Your account is not eligible for this coupon.")
    if coupon.per_user_limit is not None:
        if user_id is not None:
            used_by_user = len(
                db.execute(
                    select(CouponRedemption.id).where(
                        CouponRedemption.coupon_id == coupon.id,
                        CouponRedemption.user_id == user_id,
                    )
                ).all()
            )
            if used_by_user >= coupon.per_user_limit:
                raise ValidationError("You have already reached the per-user limit for this coupon.")
        elif guest_email:
            import hashlib

            email_hash = hashlib.sha256(guest_email.strip().lower().encode()).hexdigest()
            used_by_guest = len(
                db.execute(
                    select(CouponRedemption.id).where(
                        CouponRedemption.coupon_id == coupon.id,
                        CouponRedemption.email_hash == email_hash,
                    )
                ).all()
            )
            if used_by_guest >= coupon.per_user_limit:
                raise ValidationError("You have already reached the per-user limit for this coupon.")
    if coupon.min_order_inr is not None and subtotal < Decimal(coupon.min_order_inr):
        raise ValidationError(
            f"This coupon requires a minimum order of Rs.{coupon.min_order_inr}."
        )
    if coupon.scope == "course":
        if not course_ids or (coupon.course_id and coupon.course_id not in course_ids):
            raise ValidationError("This coupon does not apply to the selected course.")
    if coupon.scope == "plan":
        if plan_id is None or (coupon.plan_id and coupon.plan_id != plan_id):
            raise ValidationError("This coupon does not apply to the selected plan.")
    if coupon.product_code:
        covered = set(plan_product_codes or ())
        if plan_id is None or (
            coupon.product_code not in covered and PRODUCT_COMBO not in covered
        ):
            raise ValidationError("This coupon does not apply to the selected product.")

    if coupon.discount_type == "percent":
        discount = subtotal * Decimal(coupon.discount_value) / Decimal("100")
    else:
        discount = Decimal(coupon.discount_value)

    if coupon.max_discount_inr is not None:
        discount = min(discount, Decimal(coupon.max_discount_inr))
    discount = min(discount, subtotal)
    return coupon, money(discount)


# --------------------------------------------------------------------- pricing
def price_courses(db: Session, course_slugs: Sequence[str]) -> tuple[list[Course], Decimal, list[OrderItem]]:
    """Resolve references of the form ``slug`` or ``type:slug``.

    A bare slug that matches more than one course type is rejected instead of
    silently picking one (the legacy data reuses ``microsoft-fabric``).
    """
    if not course_slugs:
        raise ValidationError("At least one item is required.", details={"field": "items"})
    courses: list[Course] = []
    subtotal = Decimal("0")
    for ref in dict.fromkeys(course_slugs):  # de-duplicate, keep order
        course_type, _, slug = ref.partition(":") if ":" in ref else (None, "", ref)
        stmt = select(Course).where(Course.slug == slug)
        if course_type:
            stmt = stmt.where(Course.type == course_type)
        matches = db.execute(stmt).scalars().all()
        if not matches:
            raise NotFound(f"Course '{ref}' was not found.")
        if len(matches) > 1:
            raise ValidationError(
                f"'{slug}' exists for more than one course type. "
                "Send it as 'type:slug' (recorded:microsoft-fabric)."
            )
        course = matches[0]
        if course.status != "published":
            raise ValidationError(f"Course '{ref}' is not open for enrollment.")
        if not course.enrollment_open and course.type in ("live", "workshop"):
            raise ValidationError(f"Enrollment for '{course.title}' is currently closed.")
        now = utcnow()
        if course.sale_starts_at and course.sale_starts_at > now:
            raise ValidationError(f"Registration for '{course.title}' has not opened yet.")
        if course.sale_ends_at and course.sale_ends_at < now:
            raise ValidationError(f"Registration for '{course.title}' has closed.")
        if course.seats_total is not None and (course.seats_available is None or course.seats_available <= 0):
            raise ValidationError(f"'{course.title}' is full; no seats remaining.")
        price = money(course.charge_price)
        subtotal += price
        courses.append(course)
    return courses, money(subtotal), []


def price_plan(db: Session, plan_slug: str) -> tuple[SubscriptionPlan, Decimal]:
    plan = db.execute(
        select(SubscriptionPlan).where(
            SubscriptionPlan.slug == plan_slug, SubscriptionPlan.status == "active"
        )
    ).scalar_one_or_none()
    if plan is None:
        raise NotFound("That plan is not available.")
    return plan, money(plan.effective_price)


# --------------------------------------------------------------------- orders
def create_pending_order(
    db: Session,
    *,
    course_slugs: Sequence[str] = (),
    plan_slug: Optional[str] = None,
    coupon_code: Optional[str] = None,
    user: Optional[User] = None,
    guest: Optional[dict] = None,
) -> Order:
    """Build a pending order with server-computed totals."""
    if not course_slugs and not plan_slug:
        raise ValidationError("Select a course or a plan to continue.")

    subtotal = Decimal("0")
    items: list[OrderItem] = []
    course_ids: list[int] = []

    if course_slugs:
        courses, courses_total, _ = price_courses(db, course_slugs)
        subtotal += courses_total
        now = utcnow()
        for course in courses:
            if user is not None:
                already_active = db.execute(
                    select(Enrollment.id).where(
                        Enrollment.user_id == user.id,
                        Enrollment.course_id == course.id,
                        Enrollment.status == "active",
                        (Enrollment.access_expires_at.is_(None)) | (Enrollment.access_expires_at > now),
                    )
                ).scalar_one_or_none()
                if already_active is not None:
                    raise ValidationError(f"You are already enrolled in '{course.title}'.")
            elif guest and guest.get("email"):
                guest_email = str(guest["email"]).strip().lower()
                existing_user_enr = db.execute(
                    select(Enrollment.id)
                    .join(User, User.id == Enrollment.user_id)
                    .where(
                        User.email == guest_email,
                        User.deleted_at.is_(None),
                        Enrollment.course_id == course.id,
                        Enrollment.status == "active",
                        (Enrollment.access_expires_at.is_(None)) | (Enrollment.access_expires_at > now),
                    )
                ).scalar_one_or_none()
                existing_guest_enr = db.execute(
                    select(Enrollment.id)
                    .join(GuestCustomer, GuestCustomer.id == Enrollment.guest_customer_id)
                    .where(
                        GuestCustomer.email == guest_email,
                        Enrollment.course_id == course.id,
                        Enrollment.status == "active",
                        (Enrollment.access_expires_at.is_(None)) | (Enrollment.access_expires_at > now),
                    )
                ).scalar_one_or_none()
                if existing_user_enr is not None or existing_guest_enr is not None:
                    raise ValidationError(
                        f"This email already has an active enrollment in '{course.title}'. Please sign in to access it."
                    )
            course_ids.append(course.id)
            items.append(
                OrderItem(
                    item_type="course",
                    course_id=course.id,
                    title_snapshot=course.title,
                    unit_price_inr=money(course.charge_price),
                    quantity=1,
                    line_total_inr=money(course.charge_price),
                )
            )

    plan: Optional[SubscriptionPlan] = None
    if plan_slug:
        plan, plan_price = price_plan(db, plan_slug)
        subtotal += plan_price
        items.append(
            OrderItem(
                item_type="plan",
                plan_id=plan.id,
                title_snapshot=plan.name,
                unit_price_inr=plan_price,
                quantity=1,
                line_total_inr=plan_price,
            )
        )

    coupon = None
    discount = Decimal("0")
    if coupon_code:
        coupon, discount = _validate_coupon(
            db,
            coupon_code,
            subtotal,
            course_ids,
            plan_id=plan.id if plan else None,
            plan_product_codes=plan.product_codes if plan else (),
            user_id=user.id if user else None,
            guest_email=str(guest.get("email")) if guest and guest.get("email") else None,
        )

    total = max(subtotal - discount, Decimal("0"))

    guest_customer = None
    if user is None:
        if not guest or not guest.get("email"):
            raise ValidationError("Name, email and phone are required to complete the purchase.")

        email = str(guest["email"]).strip().lower()
        guest_customer = db.execute(
            select(GuestCustomer).where(GuestCustomer.email == email)
        ).scalar_one_or_none()
        if guest_customer is None:
            guest_customer = GuestCustomer(
                email=email,
                full_name=str(guest.get("full_name", "")).strip()[:120],
                phone=str(guest.get("phone", "")).strip()[:20],
                college=(str(guest.get("college", "")).strip()[:160] or None),
            )
            db.add(guest_customer)
            db.flush()
        else:
            guest_customer.full_name = str(guest.get("full_name", guest_customer.full_name))[:120]
            guest_customer.phone = str(guest.get("phone", guest_customer.phone))[:20]

    order = Order(
        order_ref=generate_order_ref(),
        user_id=user.id if user else None,
        guest_customer_id=guest_customer.id if guest_customer else None,
        status="pending",
        subtotal_inr=subtotal,
        discount_inr=discount,
        total_inr=total,
        currency="INR",
        coupon_id=coupon.id if coupon else None,
        source="web_user" if user else "web_guest",
        account_linking_status="not_required" if user else "pending_payment",
        expires_at=utcnow() + timedelta(minutes=30),
    )
    for item in items:
        order.items.append(item)
    db.add(order)
    db.flush()

    payment = Payment(
        order_id=order.id,
        razorpay_order_id=f"local_{order.order_ref}",  # replaced after Razorpay call
        amount_inr=total,
        status="created",
    )
    db.add(payment)
    db.commit()
    db.refresh(order)
    return order


def complete_free_order(db: Session, *, order_ref: str, user: Optional[User] = None) -> Order:
    """Explicit server-verified completion for Rs.0 orders (free items or 100%-discount coupons)."""
    order = db.execute(select(Order).where(Order.order_ref == order_ref)).scalar_one_or_none()
    if order is None:
        raise NotFound("Order not found.")
    if user is not None and order.user_id not in (None, user.id):
        raise ValidationError("This order belongs to a different account.")
    if order.status == ORDER_PAID:
        return order
    if order.expires_at and order.expires_at < utcnow():
        raise ValidationError("This checkout session has expired. Please start a new checkout.")
    for item in order.items:
        if item.item_type == "course" and item.course_id:
            course_obj = db.get(Course, item.course_id)
            if course_obj is None or course_obj.status != "published":
                raise ValidationError("This course is no longer available for enrollment.")
    if order.total_inr > 0:
        raise ValidationError("This order has a non-zero balance and requires payment.")

    if order.coupon_id:
        coupon = db.get(Coupon, order.coupon_id)
        if coupon is None or not coupon.is_active:
            raise ValidationError("The applied coupon is no longer valid.")
        order.source = "coupon_free"
        order.notes = f"Completed via 100% coupon {coupon.code}"
    else:
        if any(Decimal(item.unit_price_inr) > 0 for item in order.items):
            raise ValidationError("A valid 100% coupon is required for free checkout.")
        order.source = "free_checkout"
        order.notes = "Completed via Rs.0 free catalog item"

    order.status = ORDER_PAID
    order.paid_at = utcnow()

    _mark_coupon_used(db, order, strict=True)
    _grant_course_entitlements(db, order)
    _grant_plan_entitlement(db, order)
    _issue_invoice(db, order)
    db.commit()
    if order.user_id is not None:
        send_order_confirmation_email(db, order)
    elif order.guest_customer_id is not None:
        from app.services.guest_activation import issue_guest_activation

        issue_guest_activation(db, order, send_mail=True)
    db.refresh(order)
    return order


def create_razorpay_order(amount_inr: Decimal, receipt: str, notes: Optional[dict] = None) -> dict:
    """POST /orders on Razorpay. Raises ProviderUnavailable on any failure."""
    import httpx

    from app.core.config import settings

    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        raise ProviderUnavailable("Payment gateway is not configured.")

    payload = {
        "amount": int(money(amount_inr) * 100),
        "currency": "INR",
        "receipt": receipt,
        "notes": notes or {},
    }
    try:
        with httpx.Client(timeout=20.0) as client:
            response = client.post(
                f"{settings.RAZORPAY_API_BASE}/orders",
                json=payload,
                auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET),
            )
    except httpx.HTTPError as exc:  # network failure, timeout, DNS
        logger.error("Razorpay order creation failed: %s", exc.__class__.__name__)
        raise ProviderUnavailable("Could not reach the payment gateway. Please retry.")

    if response.status_code >= 400:
        logger.error("Razorpay order rejected: status=%s", response.status_code)
        raise ProviderUnavailable("The payment gateway rejected this order.")

    data = response.json()
    if not data.get("id"):
        raise ProviderUnavailable("The payment gateway returned an unexpected response.")
    return data


# --------------------------------------------------------------------- fulfilment
def _grant_course_entitlements(db: Session, order: Order) -> None:
    for item in order.items:
        if item.item_type != "course" or not item.course_id:
            continue
        existing = db.execute(
            select(Enrollment).where(Enrollment.order_item_id == item.id)
        ).scalar_one_or_none()
        if existing:
            continue  # idempotent; the unique key also protects this
        course_obj = db.get(Course, item.course_id)
        confirmed_at = order.paid_at or utcnow()
        if course_obj and getattr(course_obj, "validity_months", None) and course_obj.validity_months > 0:
            expires_at = add_calendar_months(confirmed_at, course_obj.validity_months)
        elif course_obj and course_obj.validity_days and course_obj.validity_days > 0:
            expires_at = confirmed_at + timedelta(days=course_obj.validity_days)
        else:
            expires_at = None
        enrollment = Enrollment(
            order_id=order.id,
            order_item_id=item.id,
            course_id=item.course_id,
            user_id=order.user_id,
            guest_customer_id=order.guest_customer_id,
            status="active",
            access_expires_at=expires_at,
        )
        if course_obj and course_obj.seats_total is not None:
            seat_res = db.execute(
                update(Course)
                .where(Course.id == course_obj.id, Course.seats_available > 0)
                .values(seats_available=Course.seats_available - 1)
            )
            if seat_res.rowcount == 0:
                raise Conflict(f"'{course_obj.title}' is full; no seats remaining.")
        db.add(enrollment)
        db.flush()

        # Notify student (if logged-in account) and active admins of the new enrollment
        if order.user_id and course_obj:
            db.add(
                StudentNotification(
                    user_id=order.user_id,
                    kind="course",
                    title=f"Enrolled in {course_obj.title}"[:160],
                    body=f"Your enrollment for {course_obj.title} is now active.",
                    link_url=f"/dashboard/courses/{course_obj.slug}",
                )
            )
        student_user = db.get(User, order.user_id) if order.user_id else None
        guest_user = db.get(GuestCustomer, order.guest_customer_id) if order.guest_customer_id else None
        student_label = (
            (student_user.full_name or student_user.email)
            if student_user
            else ((guest_user.full_name or guest_user.email) if guest_user else "New student")
        )
        course_title = item.title_snapshot or (enrollment.course.title if enrollment.course else f"Course #{item.course_id}")
        admin_ids = db.execute(
            select(User.id)
            .join(Role, User.role_id == Role.id)
            .where(
                Role.code.in_((ROLE_ADMIN, ROLE_SUPER_ADMIN)),
                User.is_active.is_(True),
                User.deleted_at.is_(None),
            )
        ).scalars().all()
        for aid in admin_ids:
            db.add(
                StudentNotification(
                    user_id=aid,
                    kind="admin_enrollment",
                    title=f"New student enrolled: {student_label}"[:160],
                    body=f"Course: {course_title}",
                    link_url="/admin/enrollments",
                )
            )

        link = None
        if enrollment.course is not None:
            link = enrollment.course.batch_whatsapp_link or enrollment.course.whatsapp_link
        if link:
            db.add(
                WhatsAppAccess(
                    enrollment_id=enrollment.id,
                    course_id=item.course_id,
                    link_ciphertext=encrypt_field(link),
                )
            )
            enrollment.whatsapp_access_granted_at = utcnow()


def _grant_plan_entitlement(db: Session, order: Order) -> None:
    if order.user_id is None:
        # A plan bought without an account is attached later by support; we
        # never invent a user silently.
        logger.warning("Plan order %s has no user_id; subscription deferred", order.order_ref)
        return

    now = order.paid_at or utcnow()
    payment_row = db.execute(
        select(Payment)
        .where(Payment.order_id == order.id, Payment.razorpay_payment_id.is_not(None))
        .order_by(Payment.id.desc())
    ).scalars().first()
    sub_source = (
        order.source
        if order.source in ("coupon_free", "free_checkout", "admin_grant")
        else "razorpay"
    )
    for item in order.items:
        if item.item_type != "plan" or not item.plan_id:
            continue
        plan = db.get(SubscriptionPlan, item.plan_id)
        if plan is None:
            continue
        db.add(
            Subscription(
                user_id=order.user_id,
                plan_id=plan.id,
                status="active",
                source=sub_source,
                started_at=now,
                current_period_start=now,
                current_period_end=now + timedelta(days=max(plan.validity_days, 1)),
                razorpay_payment_id=payment_row.razorpay_payment_id if payment_row else None,
            )
        )
        logger.info("Activated plan %s for user %s", plan.slug, order.user_id)


def _issue_invoice(db: Session, order: Order) -> None:
    exists = db.execute(select(Invoice).where(Invoice.order_id == order.id)).scalar_one_or_none()
    if exists:
        return
    count = len(db.execute(select(Invoice.id)).all())
    db.add(
        Invoice(
            invoice_no=generate_invoice_no(count + 1),
            order_id=order.id,
            user_id=order.user_id,
            guest_customer_id=order.guest_customer_id,
            total_inr=order.total_inr,
            status="issued",
        )
    )


def _mark_coupon_used(db: Session, order: Order, *, strict: bool = False) -> None:
    if not order.coupon_id:
        return
    already = db.execute(
        select(CouponRedemption).where(CouponRedemption.order_id == order.id)
    ).scalar_one_or_none()
    if already:
        return
    coupon = db.get(Coupon, order.coupon_id)
    if coupon is None:
        return
    res = db.execute(
        update(Coupon)
        .where(
            Coupon.id == coupon.id,
            (Coupon.usage_limit.is_(None)) | (Coupon.used_count < Coupon.usage_limit),
        )
        .values(used_count=Coupon.used_count + 1)
    )
    if res.rowcount == 0:
        if strict:
            db.rollback()
            raise Conflict("This coupon has reached its usage limit.")
        logger.warning("Coupon %s reached usage_limit before post-payment mark on %s", coupon.code, order.order_ref)
        return
    email_hash = None
    guest_email = order.guest.email if order.guest else None
    if guest_email:
        import hashlib

        email_hash = hashlib.sha256(guest_email.strip().lower().encode()).hexdigest()
    db.add(
        CouponRedemption(
            coupon_id=coupon.id, order_id=order.id, user_id=order.user_id, email_hash=email_hash
        )
    )


def fulfil_order(
    db: Session,
    order_ref: str,
    razorpay_payment_id: str,
    razorpay_signature: str,
    razorpay_order_id: Optional[str] = None,
    method: Optional[str] = None,
) -> Order:
    """Verify the signature, then grant access exactly once."""
    from sqlalchemy.exc import IntegrityError

    from app.core.security import razorpay_signature_is_valid

    order = db.execute(select(Order).where(Order.order_ref == order_ref)).scalar_one_or_none()
    if order is None:
        raise NotFound("Order not found.")
    if order.status == ORDER_PAID:
        return order  # idempotent replay: nothing more to do
    if order.expires_at and order.expires_at < utcnow():
        raise ValidationError("This checkout session has expired. Please start a new checkout.")
    for item in order.items:
        if item.item_type == "course" and item.course_id:
            course_obj = db.get(Course, item.course_id)
            if course_obj is None or course_obj.status != "published":
                raise ValidationError("This course is no longer available for enrollment.")

    payment = db.execute(
        select(Payment).where(Payment.order_id == order.id).order_by(Payment.id.desc())
    ).scalars().first()
    if payment is None:
        raise PaymentNotVerified("No payment is attached to this order.")

    gateway_order_id = razorpay_order_id or payment.razorpay_order_id
    if not razorpay_signature_is_valid(
        gateway_order_id, razorpay_payment_id, razorpay_signature
    ):
        payment.status = "failed"
        db.commit()
        logger.warning("Signature verification failed for order %s", order.order_ref)
        raise PaymentNotVerified("We could not verify this payment. You have not been charged.")

    # A payment id can settle exactly one order, ever.
    clash = db.execute(
        select(Payment).where(
            Payment.razorpay_payment_id == razorpay_payment_id, Payment.order_id != order.id
        )
    ).scalar_one_or_none()
    if clash is not None:
        raise Conflict("This payment has already been used for another order.")

    try:
        payment.razorpay_payment_id = razorpay_payment_id
        payment.razorpay_signature = razorpay_signature
        payment.razorpay_order_id = gateway_order_id
        payment.status = "captured"
        payment.method = method
        payment.verified_at = utcnow()

        order.status = ORDER_PAID
        order.paid_at = utcnow()
        db.flush()

        _grant_course_entitlements(db, order)
        _grant_plan_entitlement(db, order)
        _issue_invoice(db, order)
        _mark_coupon_used(db, order)
        db.commit()
    except IntegrityError:
        db.rollback()
        logger.info("Concurrent fulfilment for %s; returning existing state", order_ref)
        existing = db.execute(select(Order).where(Order.order_ref == order_ref)).scalar_one_or_none()
        if existing is None:
            raise
        return existing

    if order.user_id is not None:
        send_order_confirmation_email(db, order)
    elif order.guest_customer_id is not None:
        from app.services.guest_activation import issue_guest_activation

        issue_guest_activation(db, order, send_mail=True)
    db.refresh(order)
    return order


def send_order_confirmation_email(db: Session, order: Order, *, force: bool = False) -> bool:
    """Send post-payment confirmation email safely without ever rolling back enrollment."""
    if order.user_id is None:
        return False
    if not force and order.confirmation_email_sent_at is not None:
        return True

    student = db.get(User, order.user_id)
    if student is None or not student.email:
        return False

    from app.core.config import settings
    from app.services.email import send_course_enrollment_confirmation_email

    payment_row = db.execute(
        select(Payment)
        .where(Payment.order_id == order.id)
        .order_by(Payment.id.desc())
    ).scalars().first()
    payment_ref = (
        payment_row.razorpay_payment_id
        if payment_row and payment_row.razorpay_payment_id
        else order.order_ref
    )
    titles = [item.title_snapshot for item in order.items]
    course_label = ", ".join(titles) if titles else "Nitya CloudTech Course"
    login_url = f"{settings.FRONTEND_URL.rstrip('/')}/login"

    try:
        res = send_course_enrollment_confirmation_email(
            student.email,
            student.full_name,
            course_label,
            order.order_ref,
            payment_ref,
            float(order.total_inr),
            login_url,
        )
        if res.sent:
            order.confirmation_email_sent_at = utcnow()
            order.confirmation_email_error = None
            db.commit()
            return True
        order.confirmation_email_error = res.reason[:250]
        db.commit()
        return False
    except Exception as exc:  # noqa: BLE001
        logger.warning("Confirmation email failed for %s (%s)", order.order_ref, exc.__class__.__name__)
        order.confirmation_email_error = exc.__class__.__name__[:250]
        db.commit()
        return False
