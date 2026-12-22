"""Admin ERP Control Center API: Business Dashboard, Reports, Refunds, Instructors, Interview Templates, and Audit Logs."""
from __future__ import annotations

import csv
from datetime import datetime, timedelta, timezone
from decimal import Decimal
import io
import secrets
from typing import List, Optional

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from app.api.v1.admin import _audit
from app.core.db import get_db, utcnow
from app.core.deps import require_admin
from app.core.errors import Conflict, NotFound, ValidationError
from app.core.security import hash_password
from app.models.ai import InterviewQuestionBank, InterviewSession, ResumeDocument
from app.models.billing import (
    METRIC_MINUTE,
    METRIC_RESUME,
    METRIC_RESUME_DOWNLOAD,
    Subscription,
    Trial,
    UsageRecord,
)
from app.models.catalog import Course, CourseBatch
from app.models.commerce import (
    ORDER_CANCELLED,
    ORDER_FAILED,
    ORDER_PAID,
    ORDER_PARTIALLY_REFUNDED,
    ORDER_PENDING,
    ORDER_REFUNDED,
    Enrollment,
    GuestCustomer,
    Invoice,
    Order,
    OrderItem,
    Payment,
    Refund,
)
from app.models.content import Coupon, CouponRedemption
from app.models.entitlement import InterviewTemplate, UserTemplateGrant
from app.models.identity import (
    ROLE_INSTRUCTOR,
    ROLE_USER,
    AdminActivityLog,
    InstructorProfile,
    Role,
    User,
)
from app.models.lms import StudentNotification
from app.models.room import CourseClass
from app.services.ai.live_scraper import (
    list_presets as scraper_presets,
    run_free_live_scrape,
    validate_public_https_url,
)
from app.services.ai.question_bank import ensure_question_bank_seeded
from app.services.periods import IST, business_now, period_bounds_utc, period_key, to_business

router = APIRouter(
    prefix="/admin/erp",
    tags=["Admin · ERP"],
    dependencies=[Depends(require_admin)],
)

SENSITIVE_KEYS = {"password", "password_hash", "token", "secret", "api_key"}


def _sanitize_meta(obj):
    if isinstance(obj, dict):
        return {
            k: ("***" if str(k).lower() in SENSITIVE_KEYS else _sanitize_meta(v))
            for k, v in obj.items()
        }
    if isinstance(obj, list):
        return [_sanitize_meta(x) for x in obj]
    return obj


class InstructorCreateIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=20)
    bio: Optional[str] = Field(default=None, max_length=1000)
    expertise: Optional[str] = Field(default=None, max_length=255)
    avatar_url: Optional[str] = Field(default=None, max_length=255)
    password: Optional[str] = Field(default=None, min_length=8, max_length=128)
    course_ids: List[int] = Field(default_factory=list)
    batch_ids: List[int] = Field(default_factory=list)


class InstructorProfilePatchIn(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=20)
    bio: Optional[str] = Field(default=None, max_length=1000)
    expertise: Optional[str] = Field(default=None, max_length=255)
    avatar_url: Optional[str] = Field(default=None, max_length=255)
    is_active: Optional[bool] = None
    course_ids: Optional[List[int]] = None
    batch_ids: Optional[List[int]] = None


class InterviewTemplateUpsert(BaseModel):
    slug: Optional[str] = Field(default=None, min_length=2, max_length=80)
    title: Optional[str] = Field(default=None, min_length=2, max_length=160)
    role_title: Optional[str] = Field(default=None, min_length=2, max_length=120)
    category: Optional[str] = Field(default=None, max_length=40)
    difficulty: Optional[str] = Field(default=None, pattern="^(easy|medium|hard)$")
    description: Optional[str] = Field(default=None, max_length=500)
    prompts: Optional[List[str]] = None
    is_default: Optional[bool] = None
    is_active: Optional[bool] = None


class TemplateGrantCreate(BaseModel):
    user_id: int = Field(ge=1)
    template_ids: List[int] = Field(min_length=1, max_length=50)
    reason: str = Field(min_length=3, max_length=255)
    source: str = Field(default="admin_grant", pattern="^(admin_grant|pack|free)$")
    expires_at: Optional[datetime] = None


class TemplateGrantRevoke(BaseModel):
    reason: Optional[str] = Field(default=None, max_length=255)


class RefundCreateIn(BaseModel):
    amount_inr: float = Field(gt=0)
    reason: str = Field(min_length=3, max_length=255)
    revoke_access: bool = True


@router.get("/dashboard")
def erp_business_dashboard(
    days: int = Query(default=30, ge=7, le=365),
    db: Session = Depends(get_db),
) -> dict:
    now = utcnow()
    now_ist = business_now()
    current_month_key = period_key()
    month_start = period_bounds_utc(current_month_key)[0]
    if now_ist.month == 1:
        prev_month_key = f"{now_ist.year - 1:04d}-12"
    else:
        prev_month_key = f"{now_ist.year:04d}-{now_ist.month - 1:02d}"
    prev_month_start, prev_month_end = period_bounds_utc(prev_month_key)
    ytd_start = (
        datetime(now_ist.year, 1, 1, tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)
    )
    week_start = now - timedelta(days=7)
    day_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    since = now - timedelta(days=days)

    collected_statuses = (ORDER_PAID, ORDER_PARTIALLY_REFUNDED, ORDER_REFUNDED)
    paid_orders = db.execute(
        select(Order).where(Order.status.in_(collected_statuses))
    ).scalars().all()
    paid_order_ids = [o.id for o in paid_orders]
    refund_by_order: dict[int, float] = {}
    if paid_order_ids:
        refund_rows = db.execute(
            select(Payment.order_id, func.coalesce(func.sum(Refund.amount_inr), 0))
            .join(Refund, Refund.payment_id == Payment.id)
            .where(Payment.order_id.in_(paid_order_ids))
            .group_by(Payment.order_id)
        ).all()
        refund_by_order = {int(oid): float(amt or 0) for oid, amt in refund_rows}

    def _order_net(o: Order) -> float:
        total = float(o.total_inr or 0)
        if o.status == ORDER_REFUNDED:
            return 0.0
        refunded = refund_by_order.get(o.id, 0.0)
        return max(0.0, total - refunded)

    gross_rev = sum(float(o.subtotal_inr or 0) for o in paid_orders)
    discounts_total = sum(float(o.discount_inr or 0) for o in paid_orders)
    collected_before_refunds = sum(float(o.total_inr or 0) for o in paid_orders)
    net_rev = sum(_order_net(o) for o in paid_orders)
    total_rev = net_rev
    month_rev = sum(
        _order_net(o) for o in paid_orders if (o.paid_at or o.created_at) >= month_start
    )
    prev_month_rev = sum(
        _order_net(o)
        for o in paid_orders
        if prev_month_start <= (o.paid_at or o.created_at) < prev_month_end
    )
    ytd_rev = sum(
        _order_net(o) for o in paid_orders if (o.paid_at or o.created_at) >= ytd_start
    )
    week_rev = sum(
        _order_net(o) for o in paid_orders if (o.paid_at or o.created_at) >= week_start
    )
    today_rev = sum(
        _order_net(o) for o in paid_orders if (o.paid_at or o.created_at) >= day_start
    )

    course_sales_rev = float(
        db.execute(
            select(func.coalesce(func.sum(OrderItem.line_total_inr), 0))
            .join(Order, Order.id == OrderItem.order_id)
            .where(Order.status == ORDER_PAID, OrderItem.item_type == "course")
        ).scalar()
        or 0
    )
    plan_sales_rows = db.execute(
        select(OrderItem.line_total_inr, OrderItem.title_snapshot)
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.status == ORDER_PAID, OrderItem.item_type == "plan")
    ).all()
    resume_sales_rev = 0.0
    interview_sales_rev = 0.0
    for amt, snap in plan_sales_rows:
        low = (snap or "").lower()
        val = float(amt or 0)
        if "interview" in low and "resume" not in low:
            interview_sales_rev += val
        elif "resume" in low and "interview" not in low:
            resume_sales_rev += val
        else:
            resume_sales_rev += val / 2
            interview_sales_rev += val / 2

    total_students = int(
        db.execute(
            select(func.count(User.id)).join(Role, Role.id == User.role_id).where(Role.code == ROLE_USER)
        ).scalar()
        or 0
    )
    active_students = int(
        db.execute(
            select(func.count(User.id))
            .join(Role, Role.id == User.role_id)
            .where(Role.code == ROLE_USER, User.is_active.is_(True), User.deleted_at.is_(None))
        ).scalar()
        or 0
    )
    total_instructors = int(
        db.execute(
            select(func.count(User.id))
            .join(Role, Role.id == User.role_id)
            .where(Role.code == ROLE_INSTRUCTOR, User.deleted_at.is_(None))
        ).scalar()
        or 0
    )
    active_courses = int(
        db.execute(select(func.count(Course.id)).where(Course.status == "published")).scalar() or 0
    )
    active_batches = int(
        db.execute(select(func.count(CourseBatch.id)).where(CourseBatch.status == "open")).scalar()
        or 0
    )
    total_enrollments = int(
        db.execute(select(func.count(Enrollment.id)).where(Enrollment.status == "active")).scalar() or 0
    )
    paid_enrollments = int(
        db.execute(
            select(func.count(Enrollment.id))
            .join(Order, Order.id == Enrollment.order_id)
            .where(
                Enrollment.status == "active",
                Order.status.in_((ORDER_PAID, ORDER_PARTIALLY_REFUNDED)),
                Order.total_inr > 0,
            )
        ).scalar()
        or 0
    )
    pending_payments = int(
        db.execute(select(func.count(Order.id)).where(Order.status == ORDER_PENDING)).scalar() or 0
    )
    failed_payments = int(
        db.execute(select(func.count(Order.id)).where(Order.status == ORDER_FAILED)).scalar() or 0
    )
    successful_payments = int(
        db.execute(
            select(func.count(Order.id)).where(
                Order.status.in_((ORDER_PAID, ORDER_PARTIALLY_REFUNDED))
            )
        ).scalar()
        or 0
    )
    active_coupons = int(
        db.execute(
            select(func.count(Coupon.id)).where(
                Coupon.is_active.is_(True),
                (Coupon.ends_at.is_(None)) | (Coupon.ends_at > now),
            )
        ).scalar()
        or 0
    )
    refunds_count = int(db.execute(select(func.count(Refund.id))).scalar() or 0)
    refunds_amount = float(
        db.execute(select(func.coalesce(func.sum(Refund.amount_inr), 0))).scalar() or 0
    )
    active_trials = int(
        db.execute(
            select(func.count(Trial.id)).where(
                Trial.status == "active", Trial.revoked_at.is_(None), Trial.ends_at > now
            )
        ).scalar()
        or 0
    )
    coupon_redemptions = int(db.execute(select(func.count(CouponRedemption.id))).scalar() or 0)

    ai_resumes_total = int(
        db.execute(
            select(func.coalesce(func.sum(UsageRecord.quantity), 0)).where(
                UsageRecord.metric == METRIC_RESUME, UsageRecord.quantity > 0
            )
        ).scalar()
        or 0
    )
    ai_downloads_total = int(
        db.execute(
            select(func.coalesce(func.sum(UsageRecord.quantity), 0)).where(
                UsageRecord.metric == METRIC_RESUME_DOWNLOAD, UsageRecord.quantity > 0
            )
        ).scalar()
        or 0
    )
    ai_minutes_total = int(
        db.execute(
            select(func.coalesce(func.sum(UsageRecord.quantity), 0)).where(
                UsageRecord.metric == METRIC_MINUTE, UsageRecord.quantity > 0
            )
        ).scalar()
        or 0
    )
    ai_sessions_total = int(
        db.execute(select(func.count(InterviewSession.id))).scalar() or 0
    )

    rev_rows = db.execute(
        select(
            func.date(Order.paid_at).label("day"),
            func.coalesce(func.sum(Order.total_inr), 0).label("revenue"),
            func.count(Order.id).label("orders"),
        )
        .where(Order.status == ORDER_PAID, Order.paid_at >= since)
        .group_by(func.date(Order.paid_at))
        .order_by(func.date(Order.paid_at))
    ).all()

    enr_rows = db.execute(
        select(func.date(Enrollment.enrolled_at).label("day"), func.count(Enrollment.id).label("cnt"))
        .where(Enrollment.enrolled_at >= since)
        .group_by(func.date(Enrollment.enrolled_at))
        .order_by(func.date(Enrollment.enrolled_at))
    ).all()

    usage_rows = db.execute(
        select(
            func.date(UsageRecord.created_at).label("day"),
            UsageRecord.metric,
            func.coalesce(func.sum(UsageRecord.quantity), 0).label("qty"),
        )
        .where(UsageRecord.created_at >= since, UsageRecord.quantity > 0)
        .group_by(func.date(UsageRecord.created_at), UsageRecord.metric)
        .order_by(func.date(UsageRecord.created_at))
    ).all()
    usage_by_day: dict[str, dict] = {}
    for day, metric, qty in usage_rows:
        bucket = usage_by_day.setdefault(
            str(day), {"date": str(day), "resumes": 0, "downloads": 0, "minutes": 0}
        )
        if metric == METRIC_RESUME:
            bucket["resumes"] += int(qty or 0)
        elif metric == METRIC_RESUME_DOWNLOAD:
            bucket["downloads"] += int(qty or 0)
        elif metric == METRIC_MINUTE:
            bucket["minutes"] += int(qty or 0)

    course_rev_rows = db.execute(
        select(
            Course.slug,
            Course.title,
            func.count(OrderItem.id).label("units"),
            func.coalesce(func.sum(OrderItem.line_total_inr), 0).label("revenue"),
        )
        .join(OrderItem, OrderItem.course_id == Course.id)
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.status == ORDER_PAID)
        .group_by(Course.id)
        .order_by(desc(func.coalesce(func.sum(OrderItem.line_total_inr), 0)))
        .limit(10)
    ).all()

    pop_rows = db.execute(
        select(
            Course.slug,
            Course.title,
            func.count(Enrollment.id).label("enrollments"),
        )
        .join(Enrollment, Enrollment.course_id == Course.id)
        .where(Enrollment.status == "active")
        .group_by(Course.id)
        .order_by(desc(func.count(Enrollment.id)))
        .limit(8)
    ).all()

    total_trials = int(db.execute(select(func.count(Trial.id))).scalar() or 0)
    converted_trials = int(
        db.execute(
            select(func.count(func.distinct(Trial.user_id))).where(
                Trial.user_id.in_(
                    select(Subscription.user_id).where(Subscription.source == "razorpay")
                )
            )
        ).scalar()
        or 0
    )

    coupon_perf_rows = db.execute(
        select(
            Coupon.code,
            Coupon.used_count,
            func.coalesce(func.sum(Order.discount_inr), 0).label("discount_total"),
            func.coalesce(func.sum(Order.total_inr), 0).label("revenue_total"),
        )
        .outerjoin(Order, (Order.coupon_id == Coupon.id) & (Order.status == ORDER_PAID))
        .group_by(Coupon.id)
        .order_by(desc(Coupon.used_count))
        .limit(10)
    ).all()

    logs = db.execute(
        select(AdminActivityLog).order_by(desc(AdminActivityLog.created_at)).limit(25)
    ).scalars().all()
    actor_ids = {l.actor_user_id for l in logs if l.actor_user_id}
    actor_map = (
        {u.id: u.email for u in db.execute(select(User).where(User.id.in_(actor_ids))).scalars().all()}
        if actor_ids
        else {}
    )

    return {
        "metrics": {
            "total_revenue": round(total_rev, 2),
            "gross_revenue": round(gross_rev, 2),
            "net_revenue": round(net_rev, 2),
            "collected_before_refunds": round(collected_before_refunds, 2),
            "discounts_total": round(discounts_total, 2),
            "month_revenue": round(month_rev, 2),
            "previous_month_revenue": round(prev_month_rev, 2),
            "ytd_revenue": round(ytd_rev, 2),
            "week_revenue": round(week_rev, 2),
            "today_revenue": round(today_rev, 2),
            "course_sales": round(course_sales_rev, 2),
            "resume_builder_sales": round(resume_sales_rev, 2),
            "interview_coach_sales": round(interview_sales_rev, 2),
            "total_students": total_students,
            "active_students": active_students,
            "total_instructors": total_instructors,
            "active_courses": active_courses,
            "active_batches": active_batches,
            "total_enrollments": total_enrollments,
            "paid_enrollments": paid_enrollments,
            "pending_payments": pending_payments,
            "failed_payments": failed_payments,
            "successful_payments": successful_payments,
            "active_coupons": active_coupons,
            "refunds_count": refunds_count,
            "refunds_amount": round(refunds_amount, 2),
            "active_free_trials": active_trials,
            "coupon_redemptions": coupon_redemptions,
            "ai_resume_generations": ai_resumes_total,
            "ai_resume_downloads": ai_downloads_total,
            "ai_interview_minutes": ai_minutes_total,
            "ai_interview_sessions": ai_sessions_total,
        },
        "charts": {
            "revenue_over_time": [
                {"date": str(r.day), "revenue": float(r.revenue or 0), "orders": int(r.orders or 0)}
                for r in rev_rows
            ],
            "enrollment_trends": [
                {"date": str(r.day), "enrollments": int(r.cnt or 0)} for r in enr_rows
            ],
            "product_usage_trends": list(usage_by_day.values()),
            "course_wise_revenue": [
                {
                    "slug": r.slug,
                    "title": r.title,
                    "units": int(r.units or 0),
                    "revenue": float(r.revenue or 0),
                }
                for r in course_rev_rows
            ],
            "popular_courses": [
                {"slug": r.slug, "title": r.title, "enrollments": int(r.enrollments or 0)}
                for r in pop_rows
            ],
            "trial_conversion": {
                "total_trials": total_trials,
                "converted": converted_trials,
                "rate": round((converted_trials / total_trials) * 100, 1) if total_trials else 0.0,
            },
            "coupon_performance": [
                {
                    "code": r.code,
                    "used_count": int(r.used_count or 0),
                    "discount_total": float(r.discount_total or 0),
                    "revenue_total": float(r.revenue_total or 0),
                }
                for r in coupon_perf_rows
            ],
        },
        "recent_activity": [
            {
                "id": row.id,
                "action": row.action,
                "entity_type": row.entity_type,
                "entity_id": row.entity_id,
                "actor_email": actor_map.get(row.actor_user_id) or "system",
                "details": _sanitize_meta(row.after_json),
                "created_at": row.created_at.isoformat() + "Z",
            }
            for row in logs
        ],
    }


@router.get("/instructors")
def list_instructors_erp(db: Session = Depends(get_db)) -> dict:
    users = db.execute(
        select(User)
        .join(Role, Role.id == User.role_id)
        .where(Role.code == ROLE_INSTRUCTOR, User.deleted_at.is_(None))
        .order_by(desc(User.created_at))
    ).scalars().all()
    uids = [u.id for u in users]
    profiles = (
        {
            p.user_id: p
            for p in db.execute(
                select(InstructorProfile).where(InstructorProfile.user_id.in_(uids))
            )
            .scalars()
            .all()
        }
        if uids
        else {}
    )
    items = []
    for u in users:
        prof = profiles.get(u.id)
        courses = db.execute(
            select(Course.id, Course.title).where(Course.instructor_user_id == u.id)
        ).all()
        batches = db.execute(
            select(CourseBatch.id, CourseBatch.name, CourseBatch.course_id).where(
                CourseBatch.instructor_user_id == u.id
            )
        ).all()
        class_cnt = int(
            db.execute(
                select(func.count(CourseClass.id)).where(CourseClass.instructor_user_id == u.id)
            ).scalar()
            or 0
        )
        batch_ids = [b.id for b in batches]
        course_ids = [c.id for c in courses]
        stu_cnt = 0
        if batch_ids or course_ids:
            conds = []
            if batch_ids:
                conds.append(Enrollment.batch_id.in_(batch_ids))
            if course_ids:
                conds.append(Enrollment.course_id.in_(course_ids))
            stu_cnt = int(
                db.execute(
                    select(func.count(func.distinct(Enrollment.user_id))).where(
                        Enrollment.status == "active", or_(*conds)
                    )
                ).scalar()
                or 0
            )
        items.append(
            {
                "id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "phone": u.phone,
                "is_active": u.is_active,
                "bio": prof.bio if prof else None,
                "expertise": prof.expertise if prof else None,
                "avatar_url": prof.avatar_url if prof else None,
                "assigned_courses": [{"id": c.id, "title": c.title} for c in courses],
                "assigned_batches": [
                    {"id": b.id, "name": b.name, "course_id": b.course_id} for b in batches
                ],
                "students_count": stu_cnt,
                "classes_count": class_cnt,
                "created_at": u.created_at.isoformat() + "Z",
            }
        )
    return {"items": items}


@router.post("/instructors", status_code=201)
def create_instructor_erp(
    payload: InstructorCreateIn,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    email = payload.email.lower()
    if db.execute(select(User).where(User.email == email)).scalar_one_or_none() is not None:
        raise Conflict("An account with this email already exists.")
    role = db.execute(select(Role).where(Role.code == ROLE_INSTRUCTOR)).scalar_one_or_none()
    if role is None:
        raise NotFound("INSTRUCTOR role not configured.")

    raw_pw = payload.password or secrets.token_urlsafe(16)
    user = User(
        email=email,
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip() if payload.phone else None,
        password_hash=hash_password(raw_pw),
        role_id=role.id,
        is_active=True,
        is_email_verified=True,
        must_change_password=not bool(payload.password),
    )
    db.add(user)
    db.flush()

    db.add(
        InstructorProfile(
            user_id=user.id,
            bio=payload.bio.strip() if payload.bio else None,
            expertise=payload.expertise.strip() if payload.expertise else None,
            avatar_url=payload.avatar_url.strip() if payload.avatar_url else None,
        )
    )
    if payload.course_ids:
        for cid in payload.course_ids:
            c = db.get(Course, cid)
            if c:
                c.instructor_user_id = user.id
                c.instructor_name = user.full_name
    if payload.batch_ids:
        for bid in payload.batch_ids:
            b = db.get(CourseBatch, bid)
            if b:
                b.instructor_user_id = user.id

    _audit(
        db,
        admin,
        request,
        "instructor.create",
        "user",
        user.id,
        after={
            "email": user.email,
            "expertise": payload.expertise,
            "course_ids": payload.course_ids,
            "batch_ids": payload.batch_ids,
        },
    )
    db.commit()
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "role": ROLE_INSTRUCTOR,
        "activation_mode": "must_change_password",
    }


@router.patch("/instructors/{user_id}/profile")
def update_instructor_erp(
    user_id: int,
    payload: InstructorProfilePatchIn,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    user = db.get(User, user_id)
    if user is None or user.role_code != ROLE_INSTRUCTOR:
        raise NotFound("Instructor account not found.")

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        user.phone = payload.phone.strip() or None
    if payload.is_active is not None:
        user.is_active = payload.is_active

    prof = db.execute(
        select(InstructorProfile).where(InstructorProfile.user_id == user.id)
    ).scalar_one_or_none()
    if prof is None:
        prof = InstructorProfile(user_id=user.id)
        db.add(prof)
    if payload.bio is not None:
        prof.bio = payload.bio.strip() or None
    if payload.expertise is not None:
        prof.expertise = payload.expertise.strip() or None
    if payload.avatar_url is not None:
        prof.avatar_url = payload.avatar_url.strip() or None

    if payload.course_ids is not None:
        for existing_c in db.execute(
            select(Course).where(Course.instructor_user_id == user.id)
        ).scalars().all():
            if existing_c.id not in payload.course_ids:
                existing_c.instructor_user_id = None
        for cid in payload.course_ids:
            c = db.get(Course, cid)
            if c:
                c.instructor_user_id = user.id
                c.instructor_name = user.full_name

    if payload.batch_ids is not None:
        for existing_b in db.execute(
            select(CourseBatch).where(CourseBatch.instructor_user_id == user.id)
        ).scalars().all():
            if existing_b.id not in payload.batch_ids:
                existing_b.instructor_user_id = None
        for bid in payload.batch_ids:
            b = db.get(CourseBatch, bid)
            if b:
                b.instructor_user_id = user.id

    _audit(
        db,
        admin,
        request,
        "instructor.update",
        "user",
        user.id,
        after={
            "is_active": user.is_active,
            "expertise": prof.expertise,
            "course_ids": payload.course_ids,
            "batch_ids": payload.batch_ids,
        },
    )
    db.commit()
    return {"id": user.id, "is_active": user.is_active, "full_name": user.full_name}


@router.delete("/instructors/{user_id}")
def delete_instructor_erp(
    user_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    user = db.get(User, user_id)
    if user is None or user.role_code != ROLE_INSTRUCTOR or user.deleted_at is not None:
        raise NotFound("Instructor account not found.")

    for c in db.execute(select(Course).where(Course.instructor_user_id == user.id)).scalars().all():
        c.instructor_user_id = None
    for b in db.execute(select(CourseBatch).where(CourseBatch.instructor_user_id == user.id)).scalars().all():
        b.instructor_user_id = None

    user.is_active = False
    user.deleted_at = utcnow()
    _audit(
        db,
        admin,
        request,
        "instructor.delete",
        "user",
        user.id,
        after={"email": user.email, "full_name": user.full_name},
    )
    db.commit()
    return {"success": True, "deleted_id": user.id}


@router.get("/payments")
def list_payments_and_refunds(
    limit: int = Query(default=60, ge=1, le=200),
    db: Session = Depends(get_db),
) -> dict:
    orders = db.execute(
        select(Order).order_by(desc(Order.created_at)).limit(limit)
    ).scalars().all()
    order_ids = [o.id for o in orders]
    payments = (
        {
            p.order_id: p
            for p in db.execute(select(Payment).where(Payment.order_id.in_(order_ids)))
            .scalars()
            .all()
        }
        if order_ids
        else {}
    )
    payment_ids = [p.id for p in payments.values()]
    refunds = {}
    if payment_ids:
        for r in db.execute(select(Refund).where(Refund.payment_id.in_(payment_ids))).scalars().all():
            refunds.setdefault(r.payment_id, []).append(r)

    return {
        "items": [
            {
                "order_ref": o.order_ref,
                "status": o.status,
                "subtotal_inr": float(o.subtotal_inr),
                "discount_inr": float(o.discount_inr),
                "total_inr": float(o.total_inr),
                "source": o.source,
                "customer_email": o.guest.email if o.guest else (o.user.email if o.user else None),
                "payment_id": payments[o.id].id if o.id in payments else None,
                "razorpay_payment_id": payments[o.id].razorpay_payment_id if o.id in payments else None,
                "method": payments[o.id].method if o.id in payments else None,
                "refunds": [
                    {
                        "id": rf.id,
                        "amount_inr": float(rf.amount_inr),
                        "reason": rf.reason,
                        "status": rf.status,
                        "created_at": rf.created_at.isoformat() + "Z",
                    }
                    for rf in (refunds.get(payments[o.id].id, []) if o.id in payments else [])
                ],
                "created_at": o.created_at.isoformat() + "Z",
            }
            for o in orders
        ]
    }


@router.post("/orders/{order_ref}/refund", status_code=201)
def issue_order_refund(
    order_ref: str,
    payload: RefundCreateIn,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    order = db.execute(select(Order).where(Order.order_ref == order_ref)).scalar_one_or_none()
    if order is None:
        raise NotFound("Order not found.")
    if order.status not in (ORDER_PAID, ORDER_PARTIALLY_REFUNDED):
        raise ValidationError("Only paid orders can be refunded.")
    payment = db.execute(
        select(Payment).where(Payment.order_id == order.id).order_by(desc(Payment.id))
    ).scalar_one_or_none()
    if payment is None:
        raise ValidationError("No payment record is linked to this order.")

    already_refunded = float(
        db.execute(
            select(func.coalesce(func.sum(Refund.amount_inr), 0)).where(
                Refund.payment_id == payment.id
            )
        ).scalar()
        or 0
    )
    max_remaining = max(0.0, float(order.total_inr) - already_refunded)
    if payload.amount_inr > max_remaining + 0.01:
        raise ValidationError(f"Refund exceeds refundable balance (max Rs.{max_remaining:.2f}).")

    rf = Refund(
        payment_id=payment.id,
        amount_inr=Decimal(str(round(payload.amount_inr, 2))),
        reason=payload.reason.strip(),
        status="processed",
        created_by=admin.id,
    )
    db.add(rf)
    new_total = already_refunded + payload.amount_inr
    full_refund = new_total >= float(order.total_inr) - 0.01
    order.status = ORDER_REFUNDED if full_refund else ORDER_PARTIALLY_REFUNDED

    if full_refund and payload.revoke_access:
        for enr in db.execute(
            select(Enrollment).where(Enrollment.order_id == order.id)
        ).scalars().all():
            enr.status = "revoked"
        revoked_sub_ids: set[int] = set()
        if payment.razorpay_payment_id:
            for sub in db.execute(
                select(Subscription).where(
                    Subscription.razorpay_payment_id == payment.razorpay_payment_id
                )
            ).scalars().all():
                sub.status = "revoked"
                sub.cancelled_at = utcnow()
                revoked_sub_ids.add(sub.id)
        if order.user_id:
            plan_ids = [it.plan_id for it in order.items if it.item_type == "plan" and it.plan_id]
            if plan_ids:
                for sub in db.execute(
                    select(Subscription).where(
                        Subscription.user_id == order.user_id,
                        Subscription.plan_id.in_(plan_ids),
                        Subscription.status.in_(("active", "trial")),
                    )
                ).scalars().all():
                    if sub.id not in revoked_sub_ids:
                        sub.status = "revoked"
                        sub.cancelled_at = utcnow()

    _audit(
        db,
        admin,
        request,
        "order.refund",
        "order",
        order.order_ref,
        after={"amount_inr": payload.amount_inr, "reason": payload.reason, "full": full_refund},
    )
    db.commit()
    db.refresh(rf)
    return {
        "id": rf.id,
        "order_ref": order.order_ref,
        "order_status": order.status,
        "amount_inr": float(rf.amount_inr),
    }


def _tpl_dict(t: InterviewTemplate) -> dict:
    return {
        "id": t.id,
        "slug": t.slug,
        "title": t.title,
        "role_title": t.role_title,
        "category": t.category,
        "difficulty": t.difficulty,
        "description": t.description,
        "prompts": t.prompts_json or [],
        "is_default": t.is_default,
        "is_active": t.is_active,
        "created_at": t.created_at.isoformat() + "Z",
    }


@router.get("/interview-templates")
def list_interview_templates_admin(db: Session = Depends(get_db)) -> dict:
    rows = db.execute(
        select(InterviewTemplate).order_by(desc(InterviewTemplate.is_default), InterviewTemplate.id)
    ).scalars().all()
    return {"items": [_tpl_dict(r) for r in rows]}


@router.post("/interview-templates", status_code=201)
def create_interview_template(
    payload: InterviewTemplateUpsert,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    if not payload.slug or not payload.title or not payload.role_title:
        raise ValidationError("Template needs slug, title, and role_title.")
    slug = payload.slug.strip().lower()
    if db.execute(select(InterviewTemplate).where(InterviewTemplate.slug == slug)).scalar_one_or_none():
        raise Conflict("Template slug already exists.")
    tpl = InterviewTemplate(
        slug=slug,
        title=payload.title.strip(),
        role_title=payload.role_title.strip(),
        category=(payload.category or "technical").strip(),
        difficulty=payload.difficulty or "medium",
        description=payload.description,
        prompts_json=payload.prompts or [],
        is_default=bool(payload.is_default),
        is_active=True if payload.is_active is None else payload.is_active,
        created_by_user_id=admin.id,
    )
    db.add(tpl)
    db.flush()
    _audit(
        db, admin, request, "template.create", "interview_template", tpl.id,
        after={"slug": tpl.slug, "is_default": tpl.is_default},
    )
    db.commit()
    db.refresh(tpl)
    return _tpl_dict(tpl)


@router.patch("/interview-templates/{template_id}")
def update_interview_template(
    template_id: int,
    payload: InterviewTemplateUpsert,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    tpl = db.get(InterviewTemplate, template_id)
    if tpl is None:
        raise NotFound("Interview template not found.")
    for field in ("title", "role_title", "category", "difficulty", "description", "is_default", "is_active"):
        val = getattr(payload, field, None)
        if val is not None:
            setattr(tpl, field, val)
    if payload.prompts is not None:
        tpl.prompts_json = payload.prompts
    _audit(db, admin, request, "template.update", "interview_template", tpl.id)
    db.commit()
    db.refresh(tpl)
    return _tpl_dict(tpl)


@router.post("/interview-templates/grant", status_code=201)
def grant_interview_templates(
    payload: TemplateGrantCreate,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    student = db.get(User, payload.user_id)
    if student is None:
        raise NotFound("Student user not found.")
    templates = db.execute(
        select(InterviewTemplate).where(InterviewTemplate.id.in_(payload.template_ids))
    ).scalars().all()
    if len(templates) != len(set(payload.template_ids)):
        raise NotFound("One or more requested interview templates do not exist.")

    granted = []
    for tpl in templates:
        grant = UserTemplateGrant(
            user_id=student.id,
            template_id=tpl.id,
            granted_by_user_id=admin.id,
            source=payload.source,
            reason=payload.reason.strip(),
            expires_at=payload.expires_at,
        )
        db.add(grant)
        db.flush()
        granted.append(
            {
                "id": grant.id,
                "template_id": tpl.id,
                "template_title": tpl.title,
                "source": grant.source,
                "expires_at": grant.expires_at.isoformat() + "Z" if grant.expires_at else None,
            }
        )
    db.add(
        StudentNotification(
            user_id=student.id,
            kind="grant",
            title=f"Unlocked {len(granted)} interview template(s)"[:160],
            body=f"Templates: {', '.join(g['template_title'] for g in granted)}. Reason: {payload.reason.strip()}",
            link_url="/dashboard/interview",
        )
    )
    _audit(
        db,
        admin,
        request,
        "template.grant",
        "user",
        student.id,
        after={"template_ids": payload.template_ids, "reason": payload.reason},
    )
    db.commit()
    return {"granted": granted}


@router.get("/interview-templates/grants")
def list_template_grants(
    user_id: Optional[int] = Query(default=None, ge=1),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(UserTemplateGrant).order_by(desc(UserTemplateGrant.created_at)).limit(120)
    if user_id:
        stmt = stmt.where(UserTemplateGrant.user_id == user_id)
    rows = db.execute(stmt).scalars().all()
    uids = {r.user_id for r in rows}
    tids = {r.template_id for r in rows}
    users = (
        {u.id: u for u in db.execute(select(User).where(User.id.in_(uids))).scalars().all()}
        if uids
        else {}
    )
    tpls = (
        {
            t.id: t
            for t in db.execute(select(InterviewTemplate).where(InterviewTemplate.id.in_(tids)))
            .scalars()
            .all()
        }
        if tids
        else {}
    )
    now = utcnow()
    return {
        "items": [
            {
                "id": g.id,
                "user_id": g.user_id,
                "user_email": users[g.user_id].email if g.user_id in users else None,
                "template_id": g.template_id,
                "template_title": tpls[g.template_id].title if g.template_id in tpls else None,
                "source": g.source,
                "reason": g.reason,
                "is_active": g.revoked_at is None and (g.expires_at is None or g.expires_at > now),
                "expires_at": g.expires_at.isoformat() + "Z" if g.expires_at else None,
                "revoked_at": g.revoked_at.isoformat() + "Z" if g.revoked_at else None,
                "created_at": g.created_at.isoformat() + "Z",
            }
            for g in rows
        ]
    }


@router.post("/interview-templates/grants/{grant_id}/revoke")
def revoke_template_grant(
    grant_id: int,
    payload: TemplateGrantRevoke,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    grant = db.get(UserTemplateGrant, grant_id)
    if grant is None:
        raise NotFound("Template grant not found.")
    grant.revoked_at = utcnow()
    grant.revoked_by_user_id = admin.id
    _audit(
        db,
        admin,
        request,
        "template.revoke",
        "user_template_grant",
        grant.id,
        after={"user_id": grant.user_id, "reason": payload.reason},
    )
    db.commit()
    return {"id": grant.id, "revoked": True}


@router.get("/audit-logs")
def erp_audit_logs(
    action: Optional[str] = Query(default=None, max_length=64),
    entity_type: Optional[str] = Query(default=None, max_length=48),
    limit: int = Query(default=80, ge=1, le=250),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(AdminActivityLog).order_by(desc(AdminActivityLog.created_at))
    if action and action.strip():
        stmt = stmt.where(AdminActivityLog.action.ilike(f"%{action.strip()}%"))
    if entity_type and entity_type.strip():
        stmt = stmt.where(AdminActivityLog.entity_type == entity_type.strip())
    rows = db.execute(stmt.offset(offset).limit(limit)).scalars().all()
    uids = {r.actor_user_id for r in rows if r.actor_user_id}
    actors = (
        {u.id: u.email for u in db.execute(select(User).where(User.id.in_(uids))).scalars().all()}
        if uids
        else {}
    )
    return {
        "items": [
            {
                "id": r.id,
                "action": r.action,
                "entity_type": r.entity_type,
                "entity_id": r.entity_id,
                "actor_email": actors.get(r.actor_user_id) or "system",
                "before": _sanitize_meta(r.before_json),
                "after": _sanitize_meta(r.after_json),
                "ip": r.ip,
                "created_at": r.created_at.isoformat() + "Z",
            }
            for r in rows
        ]
    }


class QuestionBankScrapeIn(BaseModel):
    role: str = Field(default="Data Engineer", min_length=2, max_length=120)
    difficulty: str = Field(default="medium", pattern="^(easy|medium|hard)$")
    custom_url: Optional[str] = Field(default=None, max_length=500)
    use_stackexchange: bool = True
    include_official_docs: bool = True
    limit: int = Field(default=8, ge=1, le=20)
    force: bool = False


@router.get("/question-bank")
def list_question_bank_admin(
    role_slug: Optional[str] = Query(default=None, max_length=80),
    search: Optional[str] = Query(default=None, max_length=120),
    limit: int = Query(default=60, ge=1, le=200),
    db: Session = Depends(get_db),
) -> dict:
    ensure_question_bank_seeded(db)
    stmt = (
        select(InterviewQuestionBank)
        .where(InterviewQuestionBank.is_active.is_(True))
        .order_by(desc(InterviewQuestionBank.retrieved_at), desc(InterviewQuestionBank.id))
    )
    if role_slug and role_slug.strip():
        stmt = stmt.where(InterviewQuestionBank.role_slug == role_slug.strip().lower())
    if search and search.strip():
        q = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                InterviewQuestionBank.question.ilike(q),
                InterviewQuestionBank.role_title.ilike(q),
                InterviewQuestionBank.focus.ilike(q),
            )
        )
    rows = db.execute(stmt.limit(limit)).scalars().all()
    total = int(
        db.execute(
            select(func.count(InterviewQuestionBank.id)).where(
                InterviewQuestionBank.is_active.is_(True)
            )
        ).scalar()
        or 0
    )
    return {
        "total": total,
        "presets": scraper_presets(),
        "items": [
            {
                "id": r.id,
                "role_slug": r.role_slug,
                "role_title": r.role_title,
                "category": r.category,
                "difficulty": r.difficulty,
                "company": r.company,
                "question": r.question,
                "focus": r.focus,
                "summary": r.summary,
                "source_url": r.source_url,
                "source_confidence": r.source_confidence,
                "retrieved_at": r.retrieved_at.isoformat() + "Z",
            }
            for r in rows
        ],
    }


@router.post("/question-bank/scrape")
def scrape_question_bank_admin(
    payload: QuestionBankScrapeIn,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    if payload.custom_url and payload.custom_url.strip():
        if not validate_public_https_url(payload.custom_url.strip(), resolve_dns=False):
            raise ValidationError(
                "Only public HTTPS documentation URLs are allowed (private/localhost/credentialed URLs are blocked)."
            )
    result = run_free_live_scrape(
        db,
        role=payload.role,
        difficulty=payload.difficulty,
        custom_url=payload.custom_url,
        use_stackexchange=payload.use_stackexchange,
        include_official_docs=payload.include_official_docs,
        limit=payload.limit,
        force=payload.force,
    )
    _audit(
        db,
        admin,
        request,
        "question_bank.scrape",
        "interview_question_bank",
        result["role_slug"],
        after={
            "fetched": result["fetched"],
            "inserted": result["inserted"],
            "skipped_duplicates": result["skipped_duplicates"],
            "robots_blocked": result["robots_blocked"],
            "sources": result["sources_checked"],
        },
    )
    db.commit()
    return result


@router.delete("/question-bank/{item_id}")
def deactivate_question_bank_item(
    item_id: int,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    row = db.get(InterviewQuestionBank, item_id)
    if row is None:
        raise NotFound("Question bank item not found.")
    row.is_active = False
    _audit(db, admin, request, "question_bank.deactivate", "interview_question_bank", item_id)
    db.commit()
    return {"id": item_id, "is_active": False}


# ------------------------------------------------------------------ revenue analytics & CSV
def _parse_ist_date_range(
    year: Optional[int],
    month: Optional[int],
    start_date: Optional[str],
    end_date: Optional[str],
) -> tuple[Optional[datetime], Optional[datetime]]:
    start_utc: Optional[datetime] = None
    end_utc: Optional[datetime] = None
    if year is not None:
        if month is not None:
            start_utc, end_utc = period_bounds_utc(f"{year:04d}-{month:02d}")
        else:
            start_local = datetime(year, 1, 1, tzinfo=IST)
            end_local = datetime(year + 1, 1, 1, tzinfo=IST)
            start_utc = start_local.astimezone(timezone.utc).replace(tzinfo=None)
            end_utc = end_local.astimezone(timezone.utc).replace(tzinfo=None)
    if start_date:
        try:
            d = datetime.strptime(start_date.strip(), "%Y-%m-%d")
        except ValueError as exc:
            raise ValidationError("Invalid start_date; expected YYYY-MM-DD.") from exc
        start_utc = d.replace(tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)
    if end_date:
        try:
            d = datetime.strptime(end_date.strip(), "%Y-%m-%d")
        except ValueError as exc:
            raise ValidationError("Invalid end_date; expected YYYY-MM-DD.") from exc
        end_utc = (d + timedelta(days=1)).replace(tzinfo=IST).astimezone(timezone.utc).replace(tzinfo=None)
    return start_utc, end_utc


def _classify_item_product(item: OrderItem) -> str:
    if item.item_type == "course":
        return "Courses"
    snap = (item.title_snapshot or "").lower()
    if "interview" in snap and "resume" not in snap:
        return "AI Interview Coach"
    if "resume" in snap and "interview" not in snap:
        return "AI Resume Builder"
    return "AI Product Bundle"


def _item_matches_product(item: OrderItem, product_code: Optional[str]) -> bool:
    if not product_code or product_code == "all":
        return True
    pc = product_code.strip().upper()
    if pc == "COURSE":
        return item.item_type == "course"
    if pc == "RESUME_BUILDER":
        return item.item_type == "plan" and "resume" in (item.title_snapshot or "").lower()
    if pc == "INTERVIEW_COACH":
        return item.item_type == "plan" and "interview" in (item.title_snapshot or "").lower()
    return True


def _load_filtered_orders(
    db: Session,
    *,
    year: Optional[int],
    month: Optional[int],
    start_date: Optional[str],
    end_date: Optional[str],
    course_id: Optional[int],
    product_code: Optional[str],
    status: Optional[str],
    coupon_code: Optional[str],
    method: Optional[str] = None,
    search: Optional[str] = None,
):
    start_utc, end_utc = _parse_ist_date_range(year, month, start_date, end_date)
    stmt = select(Order).order_by(desc(Order.created_at))
    if status and status != "all":
        stmt = stmt.where(Order.status == status.strip().lower())
    orders = db.execute(stmt).scalars().all()

    coupon_map = {c.id: c.code for c in db.execute(select(Coupon)).scalars().all()}
    course_map = {c.id: c.title for c in db.execute(select(Course)).scalars().all()}

    order_ids = [o.id for o in orders]
    user_ids = {o.user_id for o in orders if o.user_id}
    user_map = (
        {u.id: u for u in db.execute(select(User).where(User.id.in_(user_ids))).scalars().all()}
        if user_ids
        else {}
    )
    payment_map: dict[int, Payment] = {}
    refund_by_payment: dict[int, list[Refund]] = {}
    if order_ids:
        payments = db.execute(
            select(Payment).where(Payment.order_id.in_(order_ids)).order_by(Payment.id.asc())
        ).scalars().all()
        for p in payments:
            payment_map[p.order_id] = p
        pids = [p.id for p in payments]
        if pids:
            for rf in db.execute(select(Refund).where(Refund.payment_id.in_(pids))).scalars().all():
                refund_by_payment.setdefault(rf.payment_id, []).append(rf)

    needle = search.strip().lower() if search and search.strip() else None
    coupon_filter = coupon_code.strip().upper() if coupon_code and coupon_code.strip() else None
    method_filter = method.strip().lower() if method and method.strip() and method != "all" else None

    filtered: list[dict] = []
    for o in orders:
        ts = o.paid_at or o.created_at
        if start_utc is not None and ts < start_utc:
            continue
        if end_utc is not None and ts >= end_utc:
            continue
        if course_id is not None and not any(it.course_id == course_id for it in o.items):
            continue
        if product_code and product_code != "all":
            if not any(_item_matches_product(it, product_code) for it in o.items):
                continue

        c_code = coupon_map.get(o.coupon_id) if o.coupon_id else None
        if coupon_filter and (c_code or "").upper() != coupon_filter:
            continue

        pay = payment_map.get(o.id)
        if method_filter and ((pay.method if pay else None) or "").lower() != method_filter:
            continue

        student_name = (
            user_map[o.user_id].full_name
            if o.user_id in user_map
            else (o.guest.full_name if o.guest else "Guest")
        )
        student_email = (
            user_map[o.user_id].email
            if o.user_id in user_map
            else (o.guest.email if o.guest else "")
        )
        items_label = ", ".join(it.title_snapshot for it in o.items) or o.source
        if needle:
            hay = f"{o.order_ref} {student_name} {student_email} {items_label} {c_code or ''}".lower()
            if needle not in hay:
                continue

        rfs = refund_by_payment.get(pay.id, []) if pay else []
        refund_sum = sum(float(rf.amount_inr or 0) for rf in rfs)
        if o.status == ORDER_REFUNDED and refund_sum == 0:
            refund_sum = float(o.total_inr or 0)
        is_collected = o.status in (ORDER_PAID, ORDER_PARTIALLY_REFUNDED, ORDER_REFUNDED)
        gross_paid = float(o.subtotal_inr or 0) if is_collected else 0.0
        discount_val = float(o.discount_inr or 0) if is_collected else 0.0
        paid_total = float(o.total_inr or 0) if is_collected else 0.0
        net_val = 0.0 if o.status == ORDER_REFUNDED else (max(0.0, paid_total - refund_sum) if is_collected else 0.0)

        filtered.append(
            {
                "order": o,
                "ts_utc": ts,
                "ts_ist": to_business(ts),
                "payment": pay,
                "refund_sum": refund_sum,
                "refund_status": rfs[-1].status if rfs else ("refunded" if o.status == ORDER_REFUNDED else "none"),
                "coupon_code": c_code,
                "student_name": student_name,
                "student_email": student_email,
                "items_label": items_label,
                "gross_paid": gross_paid,
                "discount_val": discount_val,
                "net_val": net_val,
                "is_collected": is_collected,
            }
        )

    return filtered, course_map, coupon_map


def _bucket_for_dt(dt_ist: datetime, granularity: str) -> tuple[str, str]:
    if granularity == "daily":
        k = dt_ist.strftime("%Y-%m-%d")
        return k, k
    if granularity == "weekly":
        iso = dt_ist.isocalendar()
        k = f"{iso.year:04d}-W{iso.week:02d}"
        return k, k
    if granularity == "yearly":
        k = f"{dt_ist.year:04d}"
        return k, k
    k = f"{dt_ist.year:04d}-{dt_ist.month:02d}"
    return k, dt_ist.strftime("%b %Y")


def _safe_csv_cell(val: object) -> str:
    s = "" if val is None else str(val)
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + s
    return s


@router.get("/revenue-analytics")
def get_revenue_analytics(
    granularity: str = Query(default="monthly", pattern="^(daily|weekly|monthly|yearly)$"),
    year: Optional[int] = Query(default=None, ge=2020, le=2100),
    month: Optional[int] = Query(default=None, ge=1, le=12),
    start_date: Optional[str] = Query(default=None, max_length=32),
    end_date: Optional[str] = Query(default=None, max_length=32),
    course_id: Optional[int] = Query(default=None, ge=1),
    product_code: Optional[str] = Query(default=None, max_length=40),
    status: Optional[str] = Query(default=None, max_length=32),
    coupon_code: Optional[str] = Query(default=None, max_length=40),
    method: Optional[str] = Query(default=None, max_length=32),
    db: Session = Depends(get_db),
) -> dict:
    rows, course_map, coupon_map = _load_filtered_orders(
        db,
        year=year,
        month=month,
        start_date=start_date,
        end_date=end_date,
        course_id=course_id,
        product_code=product_code,
        status=status,
        coupon_code=coupon_code,
        method=method,
    )

    series_map: dict[str, dict] = {}
    yearly_map: dict[str, dict] = {}
    course_rev: dict[int, dict] = {}
    product_rev: dict[str, dict] = {}
    status_map: dict[str, dict] = {}
    coupon_impact_map: dict[str, dict] = {}

    order_ids = [r["order"].id for r in rows]
    enroll_by_order: dict[int, int] = {}
    if order_ids:
        for oid, cnt in db.execute(
            select(Enrollment.order_id, func.count(Enrollment.id))
            .where(Enrollment.order_id.in_(order_ids), Enrollment.status == "active")
            .group_by(Enrollment.order_id)
        ).all():
            enroll_by_order[int(oid)] = int(cnt or 0)

    total_gross = 0.0
    total_discounts = 0.0
    total_refunds = 0.0
    total_net = 0.0
    paid_orders = 0
    pending_orders = 0
    failed_orders = 0
    refunded_orders = 0

    for row in rows:
        o: Order = row["order"]
        b_key, b_label = _bucket_for_dt(row["ts_ist"], granularity)
        sb = series_map.setdefault(
            b_key,
            {
                "bucket": b_key,
                "label": b_label,
                "gross_revenue": 0.0,
                "net_revenue": 0.0,
                "discounts": 0.0,
                "refunds": 0.0,
                "paid_orders": 0,
                "enrollments": 0,
            },
        )
        y_key = f"{row['ts_ist'].year:04d}"
        yb = yearly_map.setdefault(
            y_key,
            {
                "year": y_key,
                "gross_revenue": 0.0,
                "net_revenue": 0.0,
                "refunds": 0.0,
                "paid_orders": 0,
            },
        )

        st_entry = status_map.setdefault(o.status, {"status": o.status, "count": 0, "amount": 0.0})
        st_entry["count"] += 1
        st_entry["amount"] += float(o.total_inr or 0)

        if o.status == ORDER_PENDING:
            pending_orders += 1
        elif o.status in (ORDER_FAILED, ORDER_CANCELLED):
            failed_orders += 1
        elif o.status == ORDER_REFUNDED:
            refunded_orders += 1
        elif o.status in (ORDER_PAID, ORDER_PARTIALLY_REFUNDED):
            paid_orders += 1

        if row["is_collected"]:
            total_gross += row["gross_paid"]
            total_discounts += row["discount_val"]
            total_refunds += row["refund_sum"]
            total_net += row["net_val"]

            sb["gross_revenue"] += row["gross_paid"]
            sb["net_revenue"] += row["net_val"]
            sb["discounts"] += row["discount_val"]
            sb["refunds"] += row["refund_sum"]
            if o.status in (ORDER_PAID, ORDER_PARTIALLY_REFUNDED):
                sb["paid_orders"] += 1
                yb["paid_orders"] += 1
            sb["enrollments"] += enroll_by_order.get(o.id, 0)

            yb["gross_revenue"] += row["gross_paid"]
            yb["net_revenue"] += row["net_val"]
            yb["refunds"] += row["refund_sum"]

            if row["coupon_code"]:
                cb = coupon_impact_map.setdefault(
                    row["coupon_code"],
                    {
                        "code": row["coupon_code"],
                        "redemptions": 0,
                        "discount_total": 0.0,
                        "revenue_total": 0.0,
                    },
                )
                cb["redemptions"] += 1
                cb["discount_total"] += row["discount_val"]
                cb["revenue_total"] += row["net_val"]

            ratio = (row["net_val"] / float(o.total_inr)) if float(o.total_inr or 0) > 0 else 1.0
            for it in o.items:
                item_net = round(float(it.line_total_inr or 0) * ratio, 2)
                prod_label = _classify_item_product(it)
                pb = product_rev.setdefault(
                    prod_label, {"product": prod_label, "revenue": 0.0, "orders": 0}
                )
                pb["revenue"] += item_net
                pb["orders"] += int(it.quantity or 1)
                if it.course_id:
                    cr = course_rev.setdefault(
                        it.course_id,
                        {
                            "course_id": it.course_id,
                            "title": course_map.get(it.course_id) or it.title_snapshot,
                            "units": 0,
                            "gross_revenue": 0.0,
                            "net_revenue": 0.0,
                        },
                    )
                    cr["units"] += int(it.quantity or 1)
                    cr["gross_revenue"] += float(it.line_total_inr or 0)
                    cr["net_revenue"] += item_net

    def _round_dict(d: dict, keys: tuple[str, ...]) -> dict:
        out = dict(d)
        for k in keys:
            out[k] = round(float(out.get(k, 0)), 2)
        return out

    series = [
        _round_dict(series_map[k], ("gross_revenue", "net_revenue", "discounts", "refunds"))
        for k in sorted(series_map.keys())
    ]
    yearly_cmp = [
        _round_dict(yearly_map[k], ("gross_revenue", "net_revenue", "refunds"))
        for k in sorted(yearly_map.keys())
    ]
    all_years = sorted(
        {
            to_business(o.paid_at or o.created_at).year
            for o in db.execute(select(Order)).scalars().all()
        }
        or {business_now().year},
        reverse=True,
    )

    return {
        "granularity": granularity,
        "summary": {
            "gross_revenue": round(total_gross, 2),
            "discounts_total": round(total_discounts, 2),
            "refunds_amount": round(total_refunds, 2),
            "net_revenue": round(total_net, 2),
            "paid_orders": paid_orders,
            "pending_orders": pending_orders,
            "failed_orders": failed_orders,
            "refunded_orders": refunded_orders,
            "avg_order_value": round(total_net / paid_orders, 2) if paid_orders else 0.0,
        },
        "series": series,
        "yearly_comparison": yearly_cmp,
        "course_revenue": sorted(
            [
                _round_dict(v, ("gross_revenue", "net_revenue"))
                for v in course_rev.values()
            ],
            key=lambda x: x["net_revenue"],
            reverse=True,
        ),
        "product_revenue": sorted(
            [_round_dict(v, ("revenue",)) for v in product_rev.values()],
            key=lambda x: x["revenue"],
            reverse=True,
        ),
        "status_breakdown": [_round_dict(v, ("amount",)) for v in status_map.values()],
        "coupon_impact": sorted(
            [_round_dict(v, ("discount_total", "revenue_total")) for v in coupon_impact_map.values()],
            key=lambda x: x["revenue_total"],
            reverse=True,
        ),
        "available_filters": {
            "years": all_years,
            "courses": [{"id": cid, "title": title} for cid, title in course_map.items()],
            "coupons": sorted(set(coupon_map.values())),
        },
    }


@router.get("/transactions")
def list_or_export_transactions(
    year: Optional[int] = Query(default=None, ge=2020, le=2100),
    month: Optional[int] = Query(default=None, ge=1, le=12),
    start_date: Optional[str] = Query(default=None, max_length=32),
    end_date: Optional[str] = Query(default=None, max_length=32),
    course_id: Optional[int] = Query(default=None, ge=1),
    product_code: Optional[str] = Query(default=None, max_length=40),
    status: Optional[str] = Query(default=None, max_length=32),
    coupon_code: Optional[str] = Query(default=None, max_length=40),
    method: Optional[str] = Query(default=None, max_length=32),
    search: Optional[str] = Query(default=None, max_length=120),
    export: Optional[str] = Query(default=None, pattern="^(csv|json)$"),
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    rows, _, _ = _load_filtered_orders(
        db,
        year=year,
        month=month,
        start_date=start_date,
        end_date=end_date,
        course_id=course_id,
        product_code=product_code,
        status=status,
        coupon_code=coupon_code,
        method=method,
        search=search,
    )

    if export == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            [
                "Transaction ID",
                "Order Ref",
                "Student Name",
                "Student Email",
                "Product / Course",
                "Original Amount (INR)",
                "Discount (INR)",
                "Final Amount (INR)",
                "Coupon Code",
                "Payment Method",
                "Payment Status",
                "Refund Status",
                "Refunded (INR)",
                "Date (IST)",
            ]
        )
        for row in rows:
            o: Order = row["order"]
            pay: Optional[Payment] = row["payment"]
            txn_id = (pay.razorpay_payment_id if pay and pay.razorpay_payment_id else o.order_ref)
            writer.writerow(
                [
                    _safe_csv_cell(txn_id),
                    _safe_csv_cell(o.order_ref),
                    _safe_csv_cell(row["student_name"]),
                    _safe_csv_cell(row["student_email"]),
                    _safe_csv_cell(row["items_label"]),
                    f"{float(o.subtotal_inr or 0):.2f}",
                    f"{float(o.discount_inr or 0):.2f}",
                    f"{float(o.total_inr or 0):.2f}",
                    _safe_csv_cell(row["coupon_code"] or ""),
                    _safe_csv_cell((pay.method if pay else None) or o.source),
                    _safe_csv_cell(o.status),
                    _safe_csv_cell(row["refund_status"]),
                    f"{row['refund_sum']:.2f}",
                    row["ts_ist"].strftime("%Y-%m-%d %H:%M IST"),
                ]
            )
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": 'attachment; filename="nitya-revenue-transactions.csv"'
            },
        )

    total = len(rows)
    page = rows[offset : offset + limit]
    return {
        "items": [
            {
                "id": r["order"].id,
                "transaction_id": (
                    r["payment"].razorpay_payment_id
                    if r["payment"] and r["payment"].razorpay_payment_id
                    else r["order"].order_ref
                ),
                "order_ref": r["order"].order_ref,
                "user_id": r["order"].user_id,
                "student_name": r["student_name"],
                "student_email": r["student_email"],
                "items_label": r["items_label"],
                "original_amount_inr": round(float(r["order"].subtotal_inr or 0), 2),
                "discount_inr": round(float(r["order"].discount_inr or 0), 2),
                "final_amount_inr": round(float(r["order"].total_inr or 0), 2),
                "net_amount_inr": round(r["net_val"], 2),
                "coupon_code": r["coupon_code"],
                "payment_method": (r["payment"].method if r["payment"] else None) or r["order"].source,
                "payment_status": r["order"].status,
                "refund_status": r["refund_status"],
                "refunded_inr": round(r["refund_sum"], 2),
                "date": r["ts_utc"].isoformat() + "Z",
            }
            for r in page
        ],
        "total": total,
        "limit": limit,
        "offset": offset,
        "summary": {
            "gross_revenue": round(sum(r["gross_paid"] for r in rows), 2),
            "discounts_total": round(sum(r["discount_val"] for r in rows), 2),
            "refunds_amount": round(sum(r["refund_sum"] for r in rows), 2),
            "net_revenue": round(sum(r["net_val"] for r in rows), 2),
        },
    }
