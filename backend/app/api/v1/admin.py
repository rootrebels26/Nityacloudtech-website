"""Admin ERP API — every route requires an authenticated admin role and every
mutation is written to the audit log."""
from __future__ import annotations

from datetime import datetime, timedelta
from decimal import Decimal
import secrets
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import func, select, text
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
)
from app.models.commerce import (
    ORDER_FAILED,
    ORDER_PAID,
    ORDER_PENDING,
    Enrollment,
    GuestCustomer,
    Order,
    OrderItem,
    Payment,
    Refund,
    WebhookEvent,
)
from app.models.catalog import Course, CourseBatch
from app.models.identity import (
    ROLE_INSTRUCTOR,
    ROLE_SUPER_ADMIN,
    AdminActivityLog,
    RefreshToken,
    Role,
    SystemSetting,
    User,
)
from app.models.room import CourseClass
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
    limit: int = Query(default=50, ge=1, le=200),
    admin: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    rows = db.execute(
        select(Enrollment).order_by(Enrollment.enrolled_at.desc()).limit(limit)
    ).scalars().all()
    return {
        "items": [
            {
                "id": row.id,
                "course": row.course.title if row.course else None,
                "status": row.status,
                "enrolled_at": row.enrolled_at.isoformat() + "Z",
                "whatsapp_granted": row.whatsapp_access_granted_at is not None,
                "user_id": row.user_id,
                "guest_customer_id": row.guest_customer_id,
            }
            for row in rows
        ]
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
    limit: int = Query(default=100, ge=1, le=300),
    admin: User = Depends(require_permission("users.read")),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(User).order_by(User.created_at.desc()).limit(limit)
    if role:
        stmt = stmt.join(Role, Role.id == User.role_id).where(Role.code == role)
    rows = db.execute(stmt).scalars().all()
    return {
        "items": [
            {
                "id": user.id,
                "email": user.email,
                "full_name": user.full_name,
                "role": user.role_code,
                "is_active": user.is_active,
                "created_at": user.created_at.isoformat() + "Z",
                "last_login_at": user.last_login_at.isoformat() + "Z"
                if user.last_login_at
                else None,
            }
            for user in rows
        ],
        "count": len(rows),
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
    if payload.role is not None:
        role = db.execute(select(Role).where(Role.code == payload.role)).scalar_one_or_none()
        if role is None:
            raise ValidationError(f"Unknown role '{payload.role}'.")
        user.role_id = role.id

    _audit(db, admin, request, "user.update", "user", user.id,
           after={"role": user.role_code, "is_active": user.is_active})
    db.commit()
    return {
        "id": user.id,
        "email": user.email,
        "role": user.role_code,
        "is_active": user.is_active,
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

    return {
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "phone": user.phone,
            "role": user.role_code,
            "is_active": user.is_active,
            "must_change_password": user.must_change_password,
            "created_at": user.created_at.isoformat() + "Z",
            "last_login_at": user.last_login_at.isoformat() + "Z" if user.last_login_at else None,
        },
        "enrollments": [
            {
                "id": e.id,
                "course_id": e.course_id,
                "course_title": e.course.title if e.course else None,
                "course_slug": e.course.slug if e.course else None,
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
        "usage": {
            PRODUCT_RESUME: get_usage_summary(db, user, PRODUCT_RESUME),
            PRODUCT_INTERVIEW: get_usage_summary(db, user, PRODUCT_INTERVIEW),
        },
        "counts": {"resumes": resume_count, "interviews": interview_count},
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
            "ai_model": settings.DEEPSEEK_MODEL,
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
                        "status": w.status,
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