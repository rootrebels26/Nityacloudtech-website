"""Admin ERP API — every route requires an authenticated admin role and every
mutation is written to the audit log."""
from __future__ import annotations

from datetime import datetime, timedelta
from decimal import Decimal
import secrets
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import desc, func, or_, select, text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db, utcnow
from app.core.deps import client_ip, require_admin, require_permission, require_staff
from app.core.errors import Conflict, NotFound, ValidationError
from app.core.security import hash_password
from app.models.ai import AIUsageLog, InterviewSession, ResumeDocument
from app.models.billing import (
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    PlanProduct,
    Product,
    Subscription,
    SubscriptionPlan,
    Trial,
    UsageCounter,
    UsageRecord,
)
from app.models.commerce import (
    ORDER_FAILED,
    ORDER_PAID,
    ORDER_PARTIALLY_REFUNDED,
    ORDER_PENDING,
    ORDER_REFUNDED,
    Enrollment,
    GuestCustomer,
    Order,
    OrderItem,
    Payment,
    Refund,
    WebhookEvent,
)
from app.models.catalog import Course, CourseBatch
from app.models.content import Coupon, CouponRedemption
from app.models.entitlement import EntitlementGrant
from app.models.identity import (
    ROLE_INSTRUCTOR,
    ROLE_SUPER_ADMIN,
    ROLE_USER,
    AdminActivityLog,
    RefreshToken,
    Role,
    SystemSetting,
    User,
)
from app.models.lms import StudentNotification
from app.models.room import ChatRoom, ChatRoomRead, CourseClass
from app.services.periods import business_now, period_bounds_utc, period_key
from app.services.quota import get_usage_summary

router = APIRouter(prefix="/admin", tags=["Admin"])


def _audit(
    db: Session,
    actor: User,
    request: Request,
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    before: Optional[dict] = None,
    after: Optional[dict] = None,
) -> None:
    db.add(
        AdminActivityLog(
            actor_user_id=actor.id,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id is not None else None,
            before_json=before,
            after_json=after,
            ip=client_ip(request),
            user_agent=(request.headers.get("user-agent") or "")[:255] or None,
        )
    )


# ------------------------------------------------------------------ overview
@router.get("/overview")
def overview(
    admin: User = Depends(require_staff), db: Session = Depends(get_db)
) -> dict:
    now = utcnow()
    # Start of the current business month (Asia/Kolkata), as naive UTC
    month_start_utc = period_bounds_utc(period_key())[0]
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)

    paid = select(func.coalesce(func.sum(Order.total_inr), 0)).where(Order.status == ORDER_PAID)

    total_revenue = db.execute(paid).scalar() or Decimal("0")
    today_revenue = db.execute(paid.where(Order.paid_at >= day_start)).scalar() or Decimal("0")
    month_revenue = db.execute(paid.where(Order.paid_at >= month_start_utc)).scalar() or Decimal("0")

    counts = {
        "orders": db.execute(select(func.count(Order.id))).scalar() or 0,
        "paid_orders": db.execute(
            select(func.count(Order.id)).where(Order.status == ORDER_PAID)
        ).scalar()
        or 0,
        "pending_orders": db.execute(
            select(func.count(Order.id)).where(Order.status == ORDER_PENDING)
        ).scalar()
        or 0,
        "failed_payments": db.execute(
            select(func.count(Payment.id)).where(Payment.status == "failed")
        ).scalar()
        or 0,
        "refunded_amount": float(
            db.execute(select(func.coalesce(func.sum(Refund.amount_inr), 0))).scalar() or 0
        ),
        "users": db.execute(select(func.count(User.id))).scalar() or 0,
        "guest_customers": db.execute(select(func.count(GuestCustomer.id))).scalar() or 0,
        "active_subscriptions": db.execute(
            select(func.count(Subscription.id)).where(
                Subscription.status.in_(("active", "trial")),
                Subscription.current_period_end > now,
            )
        ).scalar()
        or 0,
        "enrollments": db.execute(select(func.count(Enrollment.id))).scalar() or 0,
        "courses": db.execute(
            select(func.count(Course.id)).where(Course.status == "published")
        ).scalar()
        or 0,
    }

    recent_orders = db.execute(
        select(Order).order_by(Order.created_at.desc()).limit(8)
    ).scalars().all()
    recent_users = db.execute(select(User).order_by(User.created_at.desc()).limit(8)).scalars().all()

    return {
        "revenue": {
            "total": float(total_revenue),
            "today": float(today_revenue),
            "this_month": float(month_revenue),
            "currency": "INR",
        },
        "counts": counts,
        "recent_orders": [
            {
                "order_ref": order.order_ref,
                "status": order.status,
                "total": float(order.total_inr),
                "created_at": order.created_at.isoformat() + "Z",
                "customer": order.guest.full_name if order.guest else None,
                "email": order.guest.email if order.guest else None,
            }
            for order in recent_orders
        ],
        "recent_users": [
            {
                "id": user.id,
                "email": user.email,
                "full_name": user.full_name,
                "created_at": user.created_at.isoformat() + "Z",
            }
            for user in recent_users
        ],
    }


# ------------------------------------------------------------------ plans
class PlanUpsert(BaseModel):
    slug: Optional[str] = Field(default=None, max_length=60)
    name: Optional[str] = Field(default=None, max_length=120)
    description: Optional[str] = None
    price_inr: Optional[float] = Field(default=None, ge=0)
    promo_price_inr: Optional[float] = Field(default=None, ge=0)
    billing_period: Optional[str] = Field(
        default=None, pattern="^(monthly|quarterly|yearly|lifetime)$"
    )
    validity_days: Optional[int] = Field(default=None, ge=1, le=3650)
    resume_limit: Optional[int] = Field(default=None, ge=0)
    interview_minutes: Optional[int] = Field(default=None, ge=0)
    daily_interview_minutes: Optional[int] = Field(default=None, ge=0)
    trial_enabled: Optional[bool] = None
    trial_days: Optional[int] = Field(default=None, ge=0, le=365)
    trial_resume_limit: Optional[int] = Field(default=None, ge=0)
    trial_interview_minutes: Optional[int] = Field(default=None, ge=0)
    features: Optional[List[str]] = None
    products: Optional[List[str]] = None
    status: Optional[str] = Field(default=None, pattern="^(active|archived)$")
    sort_order: Optional[int] = None


def _plan_dict(plan: SubscriptionPlan) -> dict:
    return {
        "id": plan.id,
        "slug": plan.slug,
        "name": plan.name,
        "description": plan.description,
        "price_inr": float(plan.price_inr),
        "promo_price_inr": float(plan.promo_price_inr)
        if plan.promo_price_inr is not None
        else None,
        "billing_period": plan.billing_period,
        "validity_days": plan.validity_days,
        "resume_limit": plan.resume_limit,
        "interview_minutes": plan.interview_minutes,
        "daily_interview_minutes": plan.daily_interview_minutes,
        "trial_enabled": plan.trial_enabled,
        "trial_days": plan.trial_days,
        "trial_resume_limit": plan.trial_resume_limit,
        "trial_interview_minutes": plan.trial_interview_minutes,
        "features": plan.features_json or [],
        "products": sorted(plan.product_codes),
        "status": plan.status,
        "sort_order": plan.sort_order,
    }


def _sync_products(db: Session, plan: SubscriptionPlan, codes: List[str]) -> None:
    db.query(PlanProduct).filter(PlanProduct.plan_id == plan.id).delete()
    for code in codes:
        product = db.execute(select(Product).where(Product.code == code)).scalar_one_or_none()
        if product is None:
            raise ValidationError(f"Unknown product code '{code}'.")
        db.add(PlanProduct(plan_id=plan.id, product_id=product.id))


@router.get("/plans")
def list_plans(admin: User = Depends(require_staff), db: Session = Depends(get_db)) -> dict:
    rows = db.execute(
        select(SubscriptionPlan).order_by(SubscriptionPlan.sort_order, SubscriptionPlan.id)
    ).scalars().all()
    return {"items": [_plan_dict(plan) for plan in rows]}


@router.post("/plans", status_code=201)
def create_plan(
    payload: PlanUpsert,
    request: Request,
    admin: User = Depends(require_permission("plans.write")),
    db: Session = Depends(get_db),
) -> dict:
    if not payload.slug or not payload.name:
        raise ValidationError("A plan needs a slug and a name.")
    exists = db.execute(
        select(SubscriptionPlan).where(SubscriptionPlan.slug == payload.slug)
    ).scalar_one_or_none()
    if exists is not None:
        raise Conflict("A plan with that slug already exists.")

    plan = SubscriptionPlan(
        slug=payload.slug,
        name=payload.name,
        description=payload.description,
        price_inr=Decimal(str(payload.price_inr or 0)),
        promo_price_inr=Decimal(str(payload.promo_price_inr))
        if payload.promo_price_inr is not None
        else None,
        billing_period=payload.billing_period or "monthly",
        validity_days=payload.validity_days or 30,
        resume_limit=payload.resume_limit,
        interview_minutes=payload.interview_minutes,
        daily_interview_minutes=payload.daily_interview_minutes,
        trial_enabled=bool(payload.trial_enabled),
        trial_days=payload.trial_days or 0,
        trial_resume_limit=payload.trial_resume_limit,
        trial_interview_minutes=payload.trial_interview_minutes,
        features_json=payload.features or [],
        status=payload.status or "active",
        sort_order=payload.sort_order or 0,
    )
    db.add(plan)
    db.flush()
    _sync_products(db, plan, payload.products or [])
    _audit(db, admin, request, "plan.create", "subscription_plan", plan.id, after=_plan_dict(plan))
    db.commit()
    db.refresh(plan)
    return _plan_dict(plan)


@router.patch("/plans/{plan_id}")
def update_plan(
    plan_id: int,
    payload: PlanUpsert,
    request: Request,
    admin: User = Depends(require_permission("plans.write")),
    db: Session = Depends(get_db),
) -> dict:
    plan = db.get(SubscriptionPlan, plan_id)
    if plan is None:
        raise NotFound("Plan not found.")
    before = _plan_dict(plan)

    for field in (
        "slug",
        "name",
        "description",
        "billing_period",
        "validity_days",
        "resume_limit",
        "interview_minutes",
        "daily_interview_minutes",
        "trial_enabled",
        "trial_days",
        "trial_resume_limit",
        "trial_interview_minutes",
        "status",
        "sort_order",
    ):
        value = getattr(payload, field, None)
        if value is not None:
            setattr(plan, field, value)
    if payload.price_inr is not None:
        plan.price_inr = Decimal(str(payload.price_inr))
    if payload.promo_price_inr is not None:
        plan.promo_price_inr = Decimal(str(payload.promo_price_inr))
    if payload.features is not None:
        plan.features_json = payload.features
    if payload.products is not None:
        _sync_products(db, plan, payload.products)

    _audit(
        db, admin, request, "plan.update", "subscription_plan", plan.id,
        before=before, after=_plan_dict(plan),
    )
    db.commit()
    db.refresh(plan)
    return _plan_dict(plan)


@router.post("/plans/{plan_id}/archive")
def archive_plan(
    plan_id: int,
    request: Request,
    admin: User = Depends(require_permission("plans.write")),
    db: Session = Depends(get_db),
) -> dict:
    plan = db.get(SubscriptionPlan, plan_id)
    if plan is None:
        raise NotFound("Plan not found.")
    before = _plan_dict(plan)
    plan.status = "archived"
    _audit(db, admin, request, "plan.archive", "subscription_plan", plan.id, before=before)
    db.commit()
    return {"success": True, "id": plan.id, "status": plan.status}


# ------------------------------------------------------------------ commerce
@router.get("/orders")
def list_orders(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    limit: int = Query(default=50, ge=1, le=200),
    admin: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(Order).order_by(Order.created_at.desc()).limit(limit)
    if status_filter:
        stmt = stmt.where(Order.status == status_filter)
    rows = db.execute(stmt).scalars().all()
    return {
        "items": [
            {
                "order_ref": order.order_ref,
                "status": order.status,
                "total": float(order.total_inr),
                "discount": float(order.discount_inr),
                "source": order.source,
                "created_at": order.created_at.isoformat() + "Z",
                "paid_at": order.paid_at.isoformat() + "Z" if order.paid_at else None,
                "customer": order.guest.full_name if order.guest else None,
                "email": order.guest.email if order.guest else None,
                "phone": order.guest.phone if order.guest else None,
                "items": [item.title_snapshot for item in order.items],
            }
            for order in rows
        ],
        "count": len(rows),
    }


@router.get("/enrollments")
def list_enrollments(
    course_id: Optional[int] = Query(default=None, ge=1),
    batch_id: Optional[int] = Query(default=None, ge=1),
    status: Optional[str] = Query(default=None, max_length=24),
    q: Optional[str] = Query(default=None, max_length=120),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    admin: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    stmt = (
        select(Enrollment)
        .outerjoin(User, User.id == Enrollment.user_id)
        .outerjoin(GuestCustomer, GuestCustomer.id == Enrollment.guest_customer_id)
    )
    if course_id is not None:
        stmt = stmt.where(Enrollment.course_id == course_id)
    if batch_id is not None:
        stmt = stmt.where(Enrollment.batch_id == batch_id)
    if status:
        stmt = stmt.where(Enrollment.status == status.strip().lower())
    if q and q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                User.email.ilike(like),
                User.full_name.ilike(like),
                GuestCustomer.email.ilike(like),
                GuestCustomer.full_name.ilike(like),
            )
        )

    total = int(db.execute(select(func.count()).select_from(stmt.subquery())).scalar() or 0)
    rows = (
        db.execute(stmt.order_by(Enrollment.enrolled_at.desc()).offset(offset).limit(limit))
        .scalars()
        .all()
    )

    user_ids = {r.user_id for r in rows if r.user_id}
    guest_ids = {r.guest_customer_id for r in rows if r.guest_customer_id}
    batch_ids = {r.batch_id for r in rows if r.batch_id}
    order_ids = {r.order_id for r in rows if r.order_id}

    users = (
        {u.id: u for u in db.execute(select(User).where(User.id.in_(user_ids))).scalars().all()}
        if user_ids
        else {}
    )
    guests = (
        {
            g.id: g
            for g in db.execute(select(GuestCustomer).where(GuestCustomer.id.in_(guest_ids)))
            .scalars()
            .all()
        }
        if guest_ids
        else {}
    )
    batches = (
        {
            b.id: b
            for b in db.execute(select(CourseBatch).where(CourseBatch.id.in_(batch_ids)))
            .scalars()
            .all()
        }
        if batch_ids
        else {}
    )
    orders = (
        {o.id: o for o in db.execute(select(Order).where(Order.id.in_(order_ids))).scalars().all()}
        if order_ids
        else {}
    )

    return {
        "items": [
            {
                "id": row.id,
                "course_id": row.course_id,
                "course": row.course.title if row.course else None,
                "batch_id": row.batch_id,
                "batch_name": batches[row.batch_id].name if row.batch_id in batches else None,
                "status": row.status,
                "enrolled_at": row.enrolled_at.isoformat() + "Z",
                "access_expires_at": (
                    row.access_expires_at.isoformat() + "Z" if row.access_expires_at else None
                ),
                "whatsapp_granted": row.whatsapp_access_granted_at is not None,
                "user_id": row.user_id,
                "student_name": (
                    users[row.user_id].full_name
                    if row.user_id in users
                    else (
                        guests[row.guest_customer_id].full_name
                        if row.guest_customer_id in guests
                        else None
                    )
                ),
                "student_email": (
                    users[row.user_id].email
                    if row.user_id in users
                    else (
                        guests[row.guest_customer_id].email
                        if row.guest_customer_id in guests
                        else None
                    )
                ),
                "guest_customer_id": row.guest_customer_id,
                "order_ref": orders[row.order_id].order_ref if row.order_id in orders else None,
            }
            for row in rows
        ],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


# ------------------------------------------------------------------ settings
class SettingItem(BaseModel):
    key: str = Field(min_length=1, max_length=80)
    value: object
    group: str = Field(default="general", max_length=40)
    is_secret: bool = False


@router.get("/settings")
def list_settings(
    admin: User = Depends(require_admin), db: Session = Depends(get_db)
) -> dict:
    rows = db.execute(
        select(SystemSetting).order_by(SystemSetting.group, SystemSetting.key)
    ).scalars().all()
    return {
        "items": [
            {
                "key": row.key,
                "value": None if row.is_secret else row.value_json,
                "group": row.group,
                "is_secret": row.is_secret,
                "updated_at": row.updated_at.isoformat() + "Z",
            }
            for row in rows
        ]
    }


@router.patch("/settings")
def upsert_settings(
    items: List[SettingItem],
    request: Request,
    admin: User = Depends(require_permission("settings.write")),
    db: Session = Depends(get_db),
) -> dict:
    saved = []
    for item in items:
        row = db.get(SystemSetting, item.key)
        before = {"value": row.value_json} if row else None
        if row is None:
            db.add(
                SystemSetting(
                    key=item.key,
                    value_json=item.value,
                    group=item.group,
                    is_secret=item.is_secret,
                    updated_by=admin.id,
                )
            )
        else:
            row.value_json = item.value
            row.group = item.group
            row.is_secret = item.is_secret
            row.updated_by = admin.id
        _audit(
            db, admin, request, "settings.update", "system_setting", item.key,
            before=before, after={"value": None if item.is_secret else item.value},
        )
        saved.append(item.key)
    db.commit()
    return {"success": True, "saved": saved}


# ------------------------------------------------------------------ admin profile & env
class AdminProfilePatch(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    email: Optional[EmailStr] = None
    phone: Optional[str] = Field(default=None, max_length=30)


@router.get("/me/profile")
def get_admin_profile(admin: User = Depends(require_admin)) -> dict:
    return {
        "id": admin.id,
        "full_name": admin.full_name,
        "email": admin.email,
        "phone": admin.phone or "",
        "role": admin.role_code,
    }


@router.patch("/me/profile")
def update_admin_profile(
    payload: AdminProfilePatch,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    before = {"full_name": admin.full_name, "email": admin.email, "phone": admin.phone}
    if payload.full_name is not None:
        admin.full_name = payload.full_name.strip()
    if payload.email is not None:
        next_email = str(payload.email).strip().lower()
        if next_email != admin.email.lower():
            exists = db.execute(
                select(User.id).where(User.email == next_email, User.id != admin.id)
            ).scalar_one_or_none()
            if exists is not None:
                raise Conflict("Another account already uses that email address.")
            admin.email = next_email
    if payload.phone is not None:
        admin.phone = payload.phone.strip() or None

    _audit(
        db,
        admin,
        request,
        "admin.profile.update",
        "user",
        admin.id,
        before=before,
        after={"full_name": admin.full_name, "email": admin.email, "phone": admin.phone},
    )
    db.commit()
    return {
        "id": admin.id,
        "full_name": admin.full_name,
        "email": admin.email,
        "phone": admin.phone or "",
        "role": admin.role_code,
    }


_ENV_CONFIG_SPEC = [
    ("AI_PROVIDER", "AI Provider", False, "Gemma AI"),
    ("AI_MODEL", "Gemma Model", False, "Gemma AI"),
    ("AI_BASE_URL", "Gemma Base URL", False, "Gemma AI"),
    ("AI_API_KEY", "Gemma AI API Key", True, "Gemma AI"),
    ("SMTP_HOST", "SMTP Host", False, "SMTP Mail"),
    ("SMTP_PORT", "SMTP Port", False, "SMTP Mail"),
    ("SMTP_USER", "SMTP Username / Email", False, "SMTP Mail"),
    ("SMTP_PASSWORD", "SMTP Mail Password", True, "SMTP Mail"),
    ("SMTP_FROM", "SMTP From Address", False, "SMTP Mail"),
    ("BUNNY_STREAM_LIBRARY_ID", "Bunny Stream Library ID", False, "Bunny Stream"),
    ("BUNNY_STREAM_API_KEY", "Bunny Stream API Key", True, "Bunny Stream"),
    ("BUNNY_STREAM_CDN_HOST", "Bunny Stream CDN Hostname", False, "Bunny Stream"),
    ("RAZORPAY_KEY_ID", "Razorpay Key ID", False, "Razorpay & App"),
    ("RAZORPAY_KEY_SECRET", "Razorpay Key Secret", True, "Razorpay & App"),
    ("FRONTEND_URL", "Frontend URL", False, "Razorpay & App"),
]


def _mask_secret(val: str) -> str:
    if not val:
        return ""
    if len(val) <= 6:
        return "••••••"
    return f"••••{val[-4:]}"


@router.get("/env-config")
def get_env_config(
    admin: User = Depends(require_permission("settings.write")),
) -> dict:
    items = []
    for key, label, is_secret, group in _ENV_CONFIG_SPEC:
        raw = str(getattr(settings, key, "") or "")
        items.append(
            {
                "key": key,
                "label": label,
                "group": group,
                "is_secret": is_secret,
                "configured": bool(raw),
                "value": _mask_secret(raw) if is_secret else raw,
            }
        )
    return {"items": items}


class EnvConfigUpdate(BaseModel):
    updates: dict[str, str] = Field(default_factory=dict)


@router.patch("/env-config")
def update_env_config(
    payload: EnvConfigUpdate,
    request: Request,
    admin: User = Depends(require_permission("settings.write")),
    db: Session = Depends(get_db),
) -> dict:
    from pathlib import Path

    allowed = {k: is_sec for k, _, is_sec, _ in _ENV_CONFIG_SPEC}
    changed: list[str] = []
    env_path = Path(__file__).resolve().parents[3] / ".env"
    existing_lines = env_path.read_text(encoding="utf-8").splitlines() if env_path.exists() else []
    line_map: dict[str, int] = {}
    for idx, line in enumerate(existing_lines):
        stripped = line.strip()
        if stripped and not stripped.startswith("#") and "=" in stripped:
            k = stripped.split("=", 1)[0].strip()
            line_map[k] = idx

    for key, raw_val in payload.updates.items():
        if key not in allowed:
            continue
        val = (raw_val or "").strip()
        if allowed[key] and (not val or val.startswith("••••")):
            continue
        if key == "SMTP_PORT":
            try:
                setattr(settings, key, int(val))
            except ValueError:
                raise ValidationError("SMTP_PORT must be a valid port number.")
        else:
            setattr(settings, key, val)
        new_line = f"{key}={val}"
        if key in line_map:
            existing_lines[line_map[key]] = new_line
        else:
            existing_lines.append(new_line)
            line_map[key] = len(existing_lines) - 1
        changed.append(key)

    if changed:
        env_path.write_text("\n".join(existing_lines) + "\n", encoding="utf-8")
        _audit(
            db,
            admin,
            request,
            "env.update",
            "env_config",
            "backend.env",
            after={"updated_keys": changed},
        )
        db.commit()
    return {"success": True, "updated": changed}


# ------------------------------------------------------------------ users
class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    role: str = Field(default="INSTRUCTOR", pattern="^(INSTRUCTOR|USER|ADMIN|STAFF|SUPER_ADMIN)$")
    phone: Optional[str] = Field(default=None, max_length=20)
    must_change_password: Optional[bool] = None


class UserPatch(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    role: Optional[str] = Field(default=None, pattern="^(INSTRUCTOR|USER|ADMIN|STAFF)$")
    is_active: Optional[bool] = None
    phone: Optional[str] = Field(default=None, max_length=20)
    admin_notes: Optional[str] = Field(default=None, max_length=2000)


class UserResetPasswordIn(BaseModel):
    temporary_password: Optional[str] = Field(default=None, min_length=8, max_length=128)


class AdminEnrollIn(BaseModel):
    course_id: int = Field(ge=1)
    batch_id: Optional[int] = Field(default=None, ge=1)
    days: Optional[int] = Field(default=None, ge=1, le=3650)


class AdminGrantPlanIn(BaseModel):
    plan_id: int = Field(ge=1)
    days: int = Field(default=30, ge=1, le=3650)


class ProductToggleIn(BaseModel):
    is_enabled: bool


@router.get("/users")
def list_users(
    role: Optional[str] = Query(default=None, max_length=32),
    q: Optional[str] = Query(default=None, max_length=120),
    status: Optional[str] = Query(default=None, pattern="^(active|inactive)$"),
    course_id: Optional[int] = Query(default=None, ge=1),
    batch_id: Optional[int] = Query(default=None, ge=1),
    trial_active: Optional[bool] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=300),
    offset: int = Query(default=0, ge=0),
    admin: User = Depends(require_permission("users.read")),
    db: Session = Depends(get_db),
) -> dict:
    now = utcnow()
    stmt = select(User).where(User.deleted_at.is_(None))
    if role:
        stmt = stmt.join(Role, Role.id == User.role_id).where(Role.code == role)
    if status == "active":
        stmt = stmt.where(User.is_active.is_(True))
    elif status == "inactive":
        stmt = stmt.where(User.is_active.is_(False))
    if q and q.strip():
        needle = q.strip()
        like = f"%{needle}%"
        filters = [User.email.ilike(like), User.full_name.ilike(like), User.phone.ilike(like)]
        if needle.isdigit():
            filters.append(User.id == int(needle))
        stmt = stmt.where(or_(*filters))
    if course_id is not None or batch_id is not None:
        enr_sub = select(Enrollment.user_id).where(Enrollment.user_id.is_not(None))
        if course_id is not None:
            enr_sub = enr_sub.where(Enrollment.course_id == course_id)
        if batch_id is not None:
            enr_sub = enr_sub.where(Enrollment.batch_id == batch_id)
        stmt = stmt.where(User.id.in_(enr_sub))
    if trial_active is not None:
        trial_sub = select(Trial.user_id).where(
            Trial.status == "active", Trial.revoked_at.is_(None), Trial.ends_at > now
        )
        stmt = stmt.where(User.id.in_(trial_sub) if trial_active else ~User.id.in_(trial_sub))

    total = int(db.execute(select(func.count()).select_from(stmt.subquery())).scalar() or 0)
    rows = db.execute(stmt.order_by(User.created_at.desc()).offset(offset).limit(limit)).scalars().all()

    user_ids = [u.id for u in rows]
    paid_map: dict[int, float] = {}
    enr_map: dict[int, list[dict]] = {}
    trial_ids: set[int] = set()
    if user_ids:
        paid_rows = db.execute(
            select(Order.user_id, func.coalesce(func.sum(Order.total_inr), 0))
            .where(
                Order.user_id.in_(user_ids),
                Order.status.in_((ORDER_PAID, ORDER_PARTIALLY_REFUNDED)),
            )
            .group_by(Order.user_id)
        ).all()
        paid_map = {int(uid): float(total_amt or 0) for uid, total_amt in paid_rows if uid}

        enr_rows = db.execute(
            select(Enrollment, Course.title, CourseBatch.name)
            .join(Course, Course.id == Enrollment.course_id)
            .outerjoin(CourseBatch, CourseBatch.id == Enrollment.batch_id)
            .where(Enrollment.user_id.in_(user_ids), Enrollment.status == "active")
        ).all()
        for e, course_title, batch_name in enr_rows:
            if e.user_id:
                enr_map.setdefault(e.user_id, []).append(
                    {
                        "id": e.id,
                        "course_id": e.course_id,
                        "course_title": course_title,
                        "batch_id": e.batch_id,
                        "batch_name": batch_name,
                    }
                )

        trial_ids = set(
            db.execute(
                select(Trial.user_id).where(
                    Trial.user_id.in_(user_ids),
                    Trial.status == "active",
                    Trial.revoked_at.is_(None),
                    Trial.ends_at > now,
                )
            )
            .scalars()
            .all()
        )

    items = []
    for user in rows:
        resume_summary = get_usage_summary(db, user, PRODUCT_RESUME)
        interview_summary = get_usage_summary(db, user, PRODUCT_INTERVIEW)
        courses = enr_map.get(user.id, [])
        items.append(
            {
                "id": user.id,
                "email": user.email,
                "full_name": user.full_name,
                "phone": user.phone,
                "role": user.role_code,
                "is_active": user.is_active,
                "admin_notes": user.admin_notes,
                "total_paid": round(paid_map.get(user.id, 0.0), 2),
                "enrolled_courses_count": len(courses),
                "enrolled_courses": courses,
                "has_active_trial": user.id in trial_ids,
                "resume_credits_remaining": resume_summary.get("resumes_remaining"),
                "interview_minutes_remaining": interview_summary.get("minutes_remaining"),
                "created_at": user.created_at.isoformat() + "Z",
                "last_login_at": user.last_login_at.isoformat() + "Z"
                if user.last_login_at
                else None,
            }
        )

    return {
        "items": items,
        "count": len(items),
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.post("/users", status_code=201)
def create_user(
    payload: UserCreate,
    request: Request,
    admin: User = Depends(require_permission("users.write")),
    db: Session = Depends(get_db),
) -> dict:
    """Admins create instructor (or student) accounts. No public admin signup."""
    from app.core.security import hash_password
    from app.models.identity import Role

    email = payload.email.strip().lower()
    exists = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
    if exists is not None:
        raise Conflict("An account with this email already exists.")

    role = db.execute(select(Role).where(Role.code == payload.role)).scalar_one_or_none()
    if role is None:
        raise ValidationError(f"Unknown role '{payload.role}'.")

    must_change = (
        payload.must_change_password
        if payload.must_change_password is not None
        else (payload.role == ROLE_INSTRUCTOR)
    )
    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role_id=role.id,
        is_active=True,
        is_email_verified=True,
        must_change_password=must_change,
    )
    db.add(user)
    db.flush()
    _audit(db, admin, request, "user.create", "user", user.id,
           after={"email": email, "role": payload.role, "must_change_password": must_change})
    db.commit()
    db.refresh(user)
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role_code,
        "is_active": user.is_active,
        "must_change_password": user.must_change_password,
    }


@router.patch("/users/{user_id}")
def update_user(
    user_id: int,
    payload: UserPatch,
    request: Request,
    admin: User = Depends(require_permission("users.write")),
    db: Session = Depends(get_db),
) -> dict:
    from app.models.identity import Role

    user = db.get(User, user_id)
    if user is None:
        raise NotFound("User not found.")

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        user.phone = payload.phone.strip() or None
    if payload.is_active is not None:
        user.is_active = payload.is_active
    if payload.admin_notes is not None:
        user.admin_notes = payload.admin_notes.strip() or None
    if payload.role is not None:
        role = db.execute(select(Role).where(Role.code == payload.role)).scalar_one_or_none()
        if role is None:
            raise ValidationError(f"Unknown role '{payload.role}'.")
        user.role_id = role.id

    _audit(
        db,
        admin,
        request,
        "user.update",
        "user",
        user.id,
        after={
            "role": user.role_code,
            "is_active": user.is_active,
            "notes_updated": payload.admin_notes is not None,
        },
    )
    db.commit()
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role_code,
        "is_active": user.is_active,
        "admin_notes": user.admin_notes,
    }


@router.get("/users/{user_id}")
def get_user_detail(
    user_id: int,
    admin: User = Depends(require_permission("users.read")),
    db: Session = Depends(get_db),
) -> dict:
    user = db.get(User, user_id)
    if user is None or user.deleted_at is not None:
        raise NotFound("User not found.")

    enrollments = db.execute(
        select(Enrollment)
        .where(Enrollment.user_id == user.id)
        .order_by(Enrollment.enrolled_at.desc())
    ).scalars().all()
    batch_ids = {e.batch_id for e in enrollments if e.batch_id}
    batch_map = (
        {
            b.id: b.name
            for b in db.execute(select(CourseBatch).where(CourseBatch.id.in_(batch_ids)))
            .scalars()
            .all()
        }
        if batch_ids
        else {}
    )

    subs = db.execute(
        select(Subscription)
        .where(Subscription.user_id == user.id)
        .order_by(Subscription.current_period_end.desc())
    ).scalars().all()
    resume_count = int(
        db.execute(select(func.count(ResumeDocument.id)).where(ResumeDocument.user_id == user.id)).scalar()
        or 0
    )
    interview_count = int(
        db.execute(
            select(func.count(InterviewSession.id)).where(
                InterviewSession.user_id == user.id, InterviewSession.is_admin_test.is_(False)
            )
        ).scalar()
        or 0
    )

    orders = db.execute(
        select(Order).where(Order.user_id == user.id).order_by(Order.created_at.desc()).limit(100)
    ).scalars().all()
    order_ids = [o.id for o in orders]
    payment_map: dict[int, Payment] = {}
    if order_ids:
        for p in (
            db.execute(select(Payment).where(Payment.order_id.in_(order_ids)).order_by(Payment.id.asc()))
            .scalars()
            .all()
        ):
            payment_map[p.order_id] = p

    coupon_rows = db.execute(
        select(CouponRedemption, Coupon.code, Order.order_ref, Order.discount_inr)
        .join(Coupon, Coupon.id == CouponRedemption.coupon_id)
        .join(Order, Order.id == CouponRedemption.order_id)
        .where(CouponRedemption.user_id == user.id)
        .order_by(CouponRedemption.redeemed_at.desc())
    ).all()

    trials = db.execute(
        select(Trial).where(Trial.user_id == user.id).order_by(Trial.started_at.desc())
    ).scalars().all()

    grants = db.execute(
        select(EntitlementGrant)
        .where(EntitlementGrant.user_id == user.id)
        .order_by(EntitlementGrant.created_at.desc())
        .limit(100)
    ).scalars().all()

    usage_ledger = db.execute(
        select(UsageRecord)
        .where(UsageRecord.user_id == user.id)
        .order_by(UsageRecord.created_at.desc())
        .limit(100)
    ).scalars().all()

    enrolled_course_ids = {e.course_id for e in enrollments if e.status == "active"}
    enrolled_batch_pairs = {(e.course_id, e.batch_id) for e in enrollments if e.status == "active"}
    chat_rooms = []
    if enrolled_course_ids:
        rooms = db.execute(
            select(ChatRoom)
            .where(ChatRoom.course_id.in_(enrolled_course_ids))
            .order_by(ChatRoom.created_at.desc())
        ).scalars().all()
        read_rows = {
            r.room_id: r.last_read_message_id
            for r in db.execute(select(ChatRoomRead).where(ChatRoomRead.user_id == user.id))
            .scalars()
            .all()
        }
        for room in rooms:
            if (room.course_id, room.batch_id) in enrolled_batch_pairs or room.batch_id is None:
                chat_rooms.append(
                    {
                        "id": room.id,
                        "course_id": room.course_id,
                        "batch_id": room.batch_id,
                        "batch_name": batch_map.get(room.batch_id) if room.batch_id else None,
                        "title": room.title,
                        "slug": room.slug,
                        "room_type": room.room_type,
                        "is_locked": room.is_locked,
                        "last_read_message_id": read_rows.get(room.id, 0),
                    }
                )

    logs = db.execute(
        select(AdminActivityLog)
        .where(
            AdminActivityLog.entity_type == "user",
            AdminActivityLog.entity_id == str(user.id),
        )
        .order_by(AdminActivityLog.created_at.desc())
        .limit(50)
    ).scalars().all()

    return {
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "phone": user.phone,
            "role": user.role_code,
            "is_active": user.is_active,
            "must_change_password": user.must_change_password,
            "admin_notes": user.admin_notes,
            "created_at": user.created_at.isoformat() + "Z",
            "last_login_at": user.last_login_at.isoformat() + "Z" if user.last_login_at else None,
        },
        "enrollments": [
            {
                "id": e.id,
                "course_id": e.course_id,
                "course_title": e.course.title if e.course else None,
                "course_slug": e.course.slug if e.course else None,
                "batch_id": e.batch_id,
                "batch_name": batch_map.get(e.batch_id) if e.batch_id else None,
                "status": e.status,
                "enrolled_at": e.enrolled_at.isoformat() + "Z",
                "access_expires_at": e.access_expires_at.isoformat() + "Z" if e.access_expires_at else None,
            }
            for e in enrollments
        ],
        "subscriptions": [
            {
                "id": s.id,
                "plan_id": s.plan_id,
                "plan_name": s.plan.name if s.plan else None,
                "status": s.status,
                "source": s.source,
                "current_period_end": s.current_period_end.isoformat() + "Z",
            }
            for s in subs
        ],
        "payments": [
            {
                "id": o.id,
                "order_ref": o.order_ref,
                "status": o.status,
                "subtotal_inr": float(o.subtotal_inr or 0),
                "discount_inr": float(o.discount_inr or 0),
                "total_inr": float(o.total_inr or 0),
                "payment_method": payment_map[o.id].method if o.id in payment_map else None,
                "razorpay_payment_id": payment_map[o.id].razorpay_payment_id if o.id in payment_map else None,
                "items": [it.title_snapshot for it in o.items],
                "created_at": o.created_at.isoformat() + "Z",
                "paid_at": o.paid_at.isoformat() + "Z" if o.paid_at else None,
            }
            for o in orders
        ],
        "coupons": [
            {
                "id": red.id,
                "code": code,
                "order_ref": order_ref,
                "discount_inr": float(disc or 0),
                "redeemed_at": red.redeemed_at.isoformat() + "Z",
            }
            for red, code, order_ref, disc in coupon_rows
        ],
        "trials": [
            {
                "id": t.id,
                "product_code": t.product_code,
                "status": t.status,
                "started_at": t.started_at.isoformat() + "Z",
                "ends_at": t.ends_at.isoformat() + "Z",
                "resumes_granted": t.resumes_granted,
                "resumes_used": t.resumes_used,
                "downloads_granted": t.downloads_granted,
                "downloads_used": t.downloads_used,
                "minutes_granted": t.minutes_granted,
                "minutes_used": t.minutes_used,
                "revoked_at": t.revoked_at.isoformat() + "Z" if t.revoked_at else None,
                "revoke_reason": t.revoke_reason,
            }
            for t in trials
        ],
        "entitlement_grants": [
            {
                "id": g.id,
                "product_code": g.product_code,
                "metric": g.metric,
                "quantity": g.quantity,
                "remaining": g.remaining,
                "grant_type": g.grant_type,
                "reason": g.reason,
                "starts_at": g.starts_at.isoformat() + "Z",
                "expires_at": g.expires_at.isoformat() + "Z" if g.expires_at else None,
                "revocable": g.revocable,
                "revoked_at": g.revoked_at.isoformat() + "Z" if g.revoked_at else None,
                "created_at": g.created_at.isoformat() + "Z",
            }
            for g in grants
        ],
        "usage_ledger": [
            {
                "id": u.id,
                "product_code": u.product_code,
                "metric": u.metric,
                "quantity": u.quantity,
                "event_type": u.event_type,
                "source": u.source,
                "reason": u.reason,
                "created_at": u.created_at.isoformat() + "Z",
            }
            for u in usage_ledger
        ],
        "chat_memberships": chat_rooms,
        "activity_history": [
            {
                "id": row.id,
                "action": row.action,
                "entity_type": row.entity_type,
                "entity_id": row.entity_id,
                "after": row.after_json,
                "created_at": row.created_at.isoformat() + "Z",
            }
            for row in logs
        ],
        "usage": {
            PRODUCT_RESUME: get_usage_summary(db, user, PRODUCT_RESUME),
            PRODUCT_INTERVIEW: get_usage_summary(db, user, PRODUCT_INTERVIEW),
        },
        "counts": {
            "resumes": resume_count,
            "interviews": interview_count,
            "total_paid": round(
                sum(
                    float(o.total_inr or 0)
                    for o in orders
                    if o.status in (ORDER_PAID, ORDER_PARTIALLY_REFUNDED)
                ),
                2,
            ),
        },
    }


@router.post("/users/{user_id}/reset-password")
def reset_user_password(
    user_id: int,
    payload: UserResetPasswordIn,
    request: Request,
    admin: User = Depends(require_permission("users.write")),
    db: Session = Depends(get_db),
) -> dict:
    user = db.get(User, user_id)
    if user is None or user.deleted_at is not None:
        raise NotFound("User not found.")

    temp_password = (payload.temporary_password or "").strip() or (
        "Nct@" + secrets.token_urlsafe(9)
    )
    user.password_hash = hash_password(temp_password)
    user.must_change_password = True
    user.failed_login_count = 0
    now = utcnow()
    db.query(RefreshToken).filter(
        RefreshToken.user_id == user.id, RefreshToken.revoked_at.is_(None)
    ).update({"revoked_at": now})

    _audit(
        db,
        admin,
        request,
        "user.reset_password",
        "user",
        user.id,
        after={"must_change_password": True},
    )
    db.commit()
    return {
        "success": True,
        "user_id": user.id,
        "email": user.email,
        "temporary_password": temp_password,
        "must_change_password": True,
    }


@router.post("/users/{user_id}/enrollments", status_code=201)
def admin_assign_course(
    user_id: int,
    payload: AdminEnrollIn,
    request: Request,
    admin: User = Depends(require_permission("enrollments.write")),
    db: Session = Depends(get_db),
) -> dict:
    user = db.get(User, user_id)
    if user is None or user.deleted_at is not None:
        raise NotFound("User not found.")
    course = db.get(Course, payload.course_id)
    if course is None:
        raise NotFound("Course not found.")
    if payload.batch_id is not None:
        batch = db.get(CourseBatch, payload.batch_id)
        if batch is None or batch.course_id != course.id:
            raise NotFound("Selected batch does not belong to this course.")

    existing = db.execute(
        select(Enrollment).where(
            Enrollment.user_id == user.id,
            Enrollment.course_id == course.id,
            Enrollment.status == "active",
        )
    ).scalar_one_or_none()
    if existing is not None:
        if payload.batch_id is not None and existing.batch_id != payload.batch_id:
            existing.batch_id = payload.batch_id
            db.commit()
        return {
            "id": existing.id,
            "already_enrolled": True,
            "course_id": course.id,
            "batch_id": existing.batch_id,
        }

    now = utcnow()
    expires = now + timedelta(days=payload.days) if payload.days else None
    order = Order(
        order_ref=f"ADM-{secrets.token_hex(6).upper()}",
        user_id=user.id,
        status=ORDER_PAID,
        subtotal_inr=Decimal("0"),
        discount_inr=Decimal("0"),
        total_inr=Decimal("0"),
        currency="INR",
        source="admin_grant",
        notes=f"Manually assigned by admin #{admin.id}",
        paid_at=now,
    )
    db.add(order)
    db.flush()
    item = OrderItem(
        order_id=order.id,
        item_type="course",
        course_id=course.id,
        title_snapshot=course.title[:180],
        unit_price_inr=Decimal("0"),
        quantity=1,
        line_total_inr=Decimal("0"),
    )
    db.add(item)
    db.flush()
    enrollment = Enrollment(
        order_id=order.id,
        order_item_id=item.id,
        user_id=user.id,
        course_id=course.id,
        batch_id=payload.batch_id,
        status="active",
        access_expires_at=expires,
    )
    db.add(enrollment)
    db.flush()
    db.add(
        StudentNotification(
            user_id=user.id,
            kind="course",
            title=f"New course added: {course.title}"[:160],
            body=f"An administrator enrolled you in {course.title}.",
            link_url=f"/dashboard/courses/{course.slug}",
        )
    )
    admin_ids = db.execute(
        select(User.id)
        .join(Role, User.role_id == Role.id)
        .where(
            Role.code.in_(("ADMIN", ROLE_SUPER_ADMIN)),
            User.is_active.is_(True),
            User.deleted_at.is_(None),
        )
    ).scalars().all()
    student_label = (user.full_name or user.email or f"Student #{user.id}").strip()
    for aid in admin_ids:
        db.add(
            StudentNotification(
                user_id=aid,
                kind="admin_enrollment",
                title=f"New student enrolled: {student_label}"[:160],
                body=f"Course: {course.title}",
                link_url="/admin/enrollments",
            )
        )
    _audit(
        db,
        admin,
        request,
        "enrollment.assign",
        "enrollment",
        enrollment.id,
        after={"user_id": user.id, "course_id": course.id},
    )
    db.commit()
    return {"id": enrollment.id, "course_id": course.id, "status": enrollment.status}


class EnrollmentPatchIn(BaseModel):
    batch_id: Optional[int] = Field(default=None, ge=1)
    status: Optional[str] = Field(default=None, pattern="^(active|suspended|revoked)$")
    extend_days: Optional[int] = Field(default=None, ge=1, le=3650)


@router.patch("/users/{user_id}/enrollments/{enrollment_id}")
def admin_update_enrollment(
    user_id: int,
    enrollment_id: int,
    payload: EnrollmentPatchIn,
    request: Request,
    admin: User = Depends(require_permission("enrollments.write")),
    db: Session = Depends(get_db),
) -> dict:
    row = db.execute(
        select(Enrollment).where(Enrollment.id == enrollment_id, Enrollment.user_id == user_id)
    ).scalar_one_or_none()
    if row is None:
        raise NotFound("Enrollment not found.")

    before = {
        "batch_id": row.batch_id,
        "status": row.status,
        "access_expires_at": row.access_expires_at.isoformat() + "Z" if row.access_expires_at else None,
    }
    if payload.batch_id is not None:
        batch = db.get(CourseBatch, payload.batch_id)
        if batch is None or batch.course_id != row.course_id:
            raise ValidationError("Batch does not belong to this course.")
        row.batch_id = batch.id
    if payload.status is not None:
        row.status = payload.status
    if payload.extend_days is not None:
        base = max(utcnow(), row.access_expires_at) if row.access_expires_at else utcnow()
        row.access_expires_at = base + timedelta(days=payload.extend_days)

    after = {
        "batch_id": row.batch_id,
        "status": row.status,
        "access_expires_at": row.access_expires_at.isoformat() + "Z" if row.access_expires_at else None,
    }
    _audit(db, admin, request, "enrollment.update", "enrollment", row.id, before=before, after=after)
    db.commit()
    return {
        "id": row.id,
        "course_id": row.course_id,
        "batch_id": row.batch_id,
        "status": row.status,
        "access_expires_at": after["access_expires_at"],
    }


@router.delete("/users/{user_id}/enrollments/{enrollment_id}")
def admin_revoke_enrollment(
    user_id: int,
    enrollment_id: int,
    request: Request,
    admin: User = Depends(require_permission("enrollments.write")),
    db: Session = Depends(get_db),
) -> dict:
    row = db.execute(
        select(Enrollment).where(Enrollment.id == enrollment_id, Enrollment.user_id == user_id)
    ).scalar_one_or_none()
    if row is None:
        raise NotFound("Enrollment not found.")
    row.status = "revoked"
    _audit(db, admin, request, "enrollment.revoke", "enrollment", row.id)
    db.commit()
    return {"success": True, "id": row.id, "status": row.status}


@router.post("/users/{user_id}/subscriptions", status_code=201)
def admin_grant_subscription(
    user_id: int,
    payload: AdminGrantPlanIn,
    request: Request,
    admin: User = Depends(require_permission("users.write")),
    db: Session = Depends(get_db),
) -> dict:
    user = db.get(User, user_id)
    if user is None or user.deleted_at is not None:
        raise NotFound("User not found.")
    plan = db.get(SubscriptionPlan, payload.plan_id)
    if plan is None:
        raise NotFound("Subscription plan not found.")

    now = utcnow()
    sub = Subscription(
        user_id=user.id,
        plan_id=plan.id,
        status="active",
        source="admin_grant",
        started_at=now,
        current_period_start=now,
        current_period_end=now + timedelta(days=payload.days),
    )
    db.add(sub)
    db.flush()
    _audit(
        db,
        admin,
        request,
        "subscription.grant",
        "subscription",
        sub.id,
        after={"user_id": user.id, "plan": plan.slug, "days": payload.days},
    )
    db.commit()
    return {"id": sub.id, "plan": plan.name, "expires_at": sub.current_period_end.isoformat() + "Z"}


@router.get("/products")
def admin_list_products(
    admin: User = Depends(require_staff), db: Session = Depends(get_db)
) -> dict:
    rows = db.execute(select(Product).order_by(Product.id)).scalars().all()
    return {
        "items": [
            {
                "id": p.id,
                "code": p.code,
                "name": p.name,
                "description": p.description,
                "is_enabled": p.is_enabled,
                "is_paid": p.is_paid,
            }
            for p in rows
        ]
    }


@router.patch("/products/{code}")
def admin_toggle_product(
    code: str,
    payload: ProductToggleIn,
    request: Request,
    admin: User = Depends(require_permission("settings.write")),
    db: Session = Depends(get_db),
) -> dict:
    product = db.execute(select(Product).where(Product.code == code)).scalar_one_or_none()
    if product is None:
        raise NotFound("Product not found.")
    product.is_enabled = payload.is_enabled

    # Keep ai_settings SystemSetting synchronized for public_config and feature guards.
    row = db.get(SystemSetting, "ai_settings")
    cfg = dict(row.value_json) if row and isinstance(row.value_json, dict) else {
        "provider": settings.AI_PROVIDER,
        "resume_enabled": settings.AI_RESUME_ENABLED,
        "interview_enabled": settings.AI_INTERVIEW_ENABLED,
    }
    if code == PRODUCT_RESUME:
        cfg["resume_enabled"] = payload.is_enabled
    elif code == PRODUCT_INTERVIEW:
        cfg["interview_enabled"] = payload.is_enabled
    if row is None:
        db.add(SystemSetting(key="ai_settings", value_json=cfg, group="ai", updated_by=admin.id))
    else:
        row.value_json = cfg
        row.updated_by = admin.id

    _audit(db, admin, request, "product.toggle", "product", code, after={"is_enabled": payload.is_enabled})
    db.commit()
    return {"code": product.code, "is_enabled": product.is_enabled}


@router.get("/monitoring/ai-usage")
def ai_usage_monitoring(
    days: int = Query(default=30, ge=1, le=365),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    since = utcnow() - timedelta(days=days)
    rows = db.execute(
        select(AIUsageLog)
        .where(AIUsageLog.created_at >= since)
        .order_by(AIUsageLog.created_at.desc())
        .limit(500)
    ).scalars().all()

    total_calls = len(rows)
    failed_calls = sum(1 for r in rows if r.status == "error")
    fallback_calls = sum(1 for r in rows if r.status == "fallback")
    prompt_tokens = sum(r.prompt_tokens for r in rows)
    completion_tokens = sum(r.completion_tokens for r in rows)
    cost_inr = round(sum(r.estimated_cost_inr for r in rows), 4)
    avg_latency = round(sum(r.latency_ms for r in rows) / total_calls, 1) if total_calls else 0.0

    by_product: dict[str, dict] = {}
    for r in rows:
        bucket = by_product.setdefault(
            r.product, {"calls": 0, "errors": 0, "tokens": 0, "cost_inr": 0.0}
        )
        bucket["calls"] += 1
        if r.status == "error":
            bucket["errors"] += 1
        bucket["tokens"] += r.prompt_tokens + r.completion_tokens
        bucket["cost_inr"] = round(bucket["cost_inr"] + r.estimated_cost_inr, 4)

    failures = [
        {
            "id": r.id,
            "product": r.product,
            "operation": r.operation,
            "provider": r.provider,
            "model": r.model,
            "error": r.error_message,
            "is_admin_test": r.is_admin_test,
            "created_at": r.created_at.isoformat() + "Z",
        }
        for r in rows
        if r.status == "error"
    ][:25]

    return {
        "range_days": days,
        "ai_provider": settings.AI_PROVIDER,
        "ai_configured": settings.ai_configured,
        "local_fallback_active": settings.use_local_ai_fallback,
        "summary": {
            "total_calls": total_calls,
            "failed_calls": failed_calls,
            "fallback_calls": fallback_calls,
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "total_tokens": prompt_tokens + completion_tokens,
            "estimated_cost_inr": cost_inr,
            "avg_latency_ms": avg_latency,
        },
        "by_product": by_product,
        "recent_failures": failures,
    }


@router.get("/monitoring/health")
def admin_system_health(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    from pathlib import Path
    from app.api.v1.chat_ws import hub

    db_ok = False
    try:
        db.execute(text("SELECT 1"))
        db_ok = True
    except Exception:  # noqa: BLE001
        db_ok = False

    upload_dir = Path(settings.UPLOAD_DIR).resolve()
    upload_ok = False
    try:
        upload_dir.mkdir(parents=True, exist_ok=True)
        probe = upload_dir / ".healthcheck"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink(missing_ok=True)
        upload_ok = True
    except OSError:
        upload_ok = False

    return {
        "status": "healthy" if (db_ok and upload_ok) else "degraded",
        "checks": {
            "database": db_ok,
            "upload_storage": upload_ok,
            "smtp_configured": settings.smtp_configured,
            "ai_provider_configured": settings.ai_configured,
            "ai_local_fallback": settings.use_local_ai_fallback,
            "razorpay_configured": bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET),
        },
        "runtime": {
            "env": settings.APP_ENV,
            "ai_provider": settings.AI_PROVIDER,
            "ai_model": settings.AI_MODEL,
            "websocket_active_rooms": len(hub._rooms),
        },
    }


@router.get("/monitoring/jobs")
def admin_background_jobs(
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    now = utcnow()
    upcoming_classes = db.execute(
        select(CourseClass)
        .where(CourseClass.starts_at >= now)
        .order_by(CourseClass.starts_at)
        .limit(10)
    ).scalars().all()
    expiring_trials = db.execute(
        select(Trial)
        .where(Trial.status == "active", Trial.ends_at <= now + timedelta(days=3))
        .order_by(Trial.ends_at)
        .limit(10)
    ).scalars().all()
    webhooks = db.execute(
        select(WebhookEvent).order_by(WebhookEvent.received_at.desc()).limit(10)
    ).scalars().all()

    return {
        "jobs": [
            {
                "name": "scheduled_live_classes",
                "count": len(upcoming_classes),
                "items": [
                    {
                        "id": c.id,
                        "title": c.title,
                        "starts_at": c.starts_at.isoformat() + "Z",
                        "status": c.status,
                    }
                    for c in upcoming_classes
                ],
            },
            {
                "name": "expiring_trials_next_72h",
                "count": len(expiring_trials),
                "items": [
                    {
                        "id": t.id,
                        "user_id": t.user_id,
                        "product": t.product_code,
                        "ends_at": t.ends_at.isoformat() + "Z",
                    }
                    for t in expiring_trials
                ],
            },
            {
                "name": "recent_razorpay_webhooks",
                "count": len(webhooks),
                "items": [
                    {
                        "id": w.id,
                        "event": w.event_type,
                        "status": (
                            "failed"
                            if w.processing_error
                            else (
                                "processed"
                                if w.processed_at
                                else ("valid" if w.signature_valid else "invalid")
                            )
                        ),
                        "received_at": w.received_at.isoformat() + "Z",
                    }
                    for w in webhooks
                ],
            },
        ]
    }


@router.get("/activity")
def list_activity(
    action: Optional[str] = Query(default=None, max_length=64),
    limit: int = Query(default=50, ge=1, le=200),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(AdminActivityLog).order_by(AdminActivityLog.created_at.desc()).limit(limit)
    if action:
        stmt = stmt.where(AdminActivityLog.action.contains(action.strip()))
    rows = db.execute(stmt).scalars().all()
    actor_ids = {r.actor_user_id for r in rows if r.actor_user_id}
    actors = {}
    if actor_ids:
        for u in db.execute(select(User).where(User.id.in_(actor_ids))).scalars().all():
            actors[u.id] = u.email
    return {
        "items": [
            {
                "id": row.id,
                "action": row.action,
                "entity_type": row.entity_type,
                "entity_id": row.entity_id,
                "actor_user_id": row.actor_user_id,
                "actor_email": actors.get(row.actor_user_id),
                "after": row.after_json,
                "ip": row.ip,
                "created_at": row.created_at.isoformat() + "Z",
            }
            for row in rows
        ]
    }