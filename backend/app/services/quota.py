"""Entitlement resolution and server-authoritative quota metering.

The client may *read* remaining quota but can never *set* it. Usage is
recorded only after the server produced a result, inside the same
transaction that validates the remaining allowance.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.errors import QuotaExceeded
from app.models.billing import (
    METRIC_MINUTE,
    METRIC_RESUME,
    PRODUCT_COMBO,
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    Subscription,
    SubscriptionPlan,
    Trial,
    UsageCounter,
    UsageRecord,
)
from app.models.identity import User
from app.services.periods import next_period_reset_utc, period_key

RESUME_METRICS = {METRIC_RESUME, "resume_optimized"}


@dataclass
class Entitlement:
    product_code: str
    allowed: bool
    source: str  # "subscription" | "trial" | "none"
    plan_name: Optional[str] = None
    plan_id: Optional[int] = None
    resume_limit: Optional[int] = None
    minutes_limit: Optional[int] = None
    period_key_value: str = ""
    expires_at: Optional[datetime] = None
    status: str = "inactive"


def plan_covers(plan: SubscriptionPlan, product_code: str) -> bool:
    codes = set(plan.product_codes)
    if PRODUCT_COMBO in codes:
        return True
    return product_code in codes


def active_subscription(db: Session, user_id: int, product_code: str) -> Optional[Subscription]:
    """Paid subscription only.

    Trial rows are deliberately excluded: a trial must be limited by the
    trial quotas, never by the full plan limits.
    """
    now = utcnow()
    rows = db.execute(
        select(Subscription).where(
            Subscription.user_id == user_id,
            Subscription.status.in_(("active", "trial")),
            Subscription.source != "trial",
            Subscription.current_period_end > now,
        )
    ).scalars().all()
    for sub in rows:
        if sub.plan and plan_covers(sub.plan, product_code):
            return sub
    return None


def active_trial(db: Session, user_id: int, product_code: str) -> Optional[Trial]:
    trial = db.execute(
        select(Trial).where(
            Trial.user_id == user_id,
            Trial.product_code == product_code,
            Trial.status == "active",
        )
    ).scalar_one_or_none()
    if trial and trial.ends_at > utcnow():
        return trial
    return None


def resolve_entitlement(db: Session, user: User, product_code: str) -> Entitlement:
    key = period_key()
    sub = active_subscription(db, user.id, product_code)
    if sub and sub.plan:
        return Entitlement(
            product_code=product_code,
            allowed=True,
            source="subscription",
            plan_name=sub.plan.name,
            plan_id=sub.plan.id,
            resume_limit=sub.plan.resume_limit,
            minutes_limit=sub.plan.interview_minutes,
            period_key_value=key,
            expires_at=sub.current_period_end,
            status=sub.status,
        )

    trial = active_trial(db, user.id, product_code)
    if trial:
        return Entitlement(
            product_code=product_code,
            allowed=True,
            source="trial",
            plan_name="Free Trial",
            plan_id=trial.plan_id,
            resume_limit=trial.resumes_granted,
            minutes_limit=trial.minutes_granted,
            period_key_value=key,
            expires_at=trial.ends_at,
            status="trial",
        )

    return Entitlement(
        product_code=product_code,
        allowed=False,
        source="none",
        period_key_value=key,
        status="inactive",
    )


def products_for_plan(plan: SubscriptionPlan) -> set[str]:
    codes = set(plan.product_codes)
    if PRODUCT_COMBO in codes:
        return {PRODUCT_RESUME, PRODUCT_INTERVIEW}
    return codes


def _counter(db: Session, user_id: int, product_code: str, key: str) -> UsageCounter:
    row = db.execute(
        select(UsageCounter)
        .where(
            UsageCounter.user_id == user_id,
            UsageCounter.product_code == product_code,
            UsageCounter.period_key == key,
        )
        .with_for_update()
    ).scalar_one_or_none()
    if row is None:
        row = UsageCounter(user_id=user_id, product_code=product_code, period_key=key)
        db.add(row)
        db.flush()
    return row


def get_usage_summary(db: Session, user: User, product_code: str) -> dict:
    ent = resolve_entitlement(db, user, product_code)
    key = ent.period_key_value or period_key()
    counter = db.execute(
        select(UsageCounter).where(
            UsageCounter.user_id == user.id,
            UsageCounter.product_code == product_code,
            UsageCounter.period_key == key,
        )
    ).scalar_one_or_none()

    resumes_used = counter.resumes_used if counter else 0
    minutes_used = counter.minutes_used if counter else 0

    return {
        "product_code": product_code,
        "plan": ent.plan_name,
        "source": ent.source,
        "status": ent.status,
        "period": key,
        "resets_on": next_period_reset_utc().isoformat() + "Z",
        "expires_at": ent.expires_at.isoformat() + "Z" if ent.expires_at else None,
        "resumes_used": resumes_used,
        "resumes_limit": ent.resume_limit,
        "resumes_remaining": max(ent.resume_limit - resumes_used, 0)
        if ent.resume_limit is not None
        else None,
        "minutes_used": minutes_used,
        "minutes_limit": ent.minutes_limit,
        "minutes_remaining": max(ent.minutes_limit - minutes_used, 0)
        if ent.minutes_limit is not None
        else None,
    }


def _raise_exceeded(ent: Entitlement, metric: str, remaining: Optional[int]) -> None:
    raise QuotaExceeded(
        f"You have used your {ent.plan_name or 'plan'} allowance for this period.",
        details={
            "product_code": ent.product_code,
            "metric": metric,
            "remaining": remaining or 0,
            "period": ent.period_key_value,
            "resets_on": next_period_reset_utc().isoformat() + "Z",
            "upgrade_url": "/pricing",
        },
    )


def check_available(
    db: Session, user: User, product_code: str, metric: str, quantity: int = 1
) -> Entitlement:
    """Validate without consuming (used before starting an expensive call)."""
    ent = resolve_entitlement(db, user, product_code)
    if not ent.allowed:
        raise QuotaExceeded(
            "You need an active plan to use this feature.",
            details={"product_code": product_code, "upgrade_url": "/pricing"},
        )
    counter = db.execute(
        select(UsageCounter).where(
            UsageCounter.user_id == user.id,
            UsageCounter.product_code == product_code,
            UsageCounter.period_key == ent.period_key_value,
        )
    ).scalar_one_or_none()

    if metric in RESUME_METRICS and ent.resume_limit is not None:
        used = counter.resumes_used if counter else 0
        if used + quantity > ent.resume_limit:
            _raise_exceeded(ent, metric, ent.resume_limit - used)
    if metric == METRIC_MINUTE and ent.minutes_limit is not None:
        used = counter.minutes_used if counter else 0
        if used + quantity > ent.minutes_limit:
            _raise_exceeded(ent, metric, ent.minutes_limit - used)
    return ent


def consume(
    db: Session,
    user: User,
    product_code: str,
    metric: str,
    quantity: int = 1,
    reference_type: Optional[str] = None,
    reference_id: Optional[int] = None,
    meta: Optional[dict] = None,
    commit: bool = True,
) -> dict:
    """Atomically consume quota: check, append ledger, bump counter."""
    if quantity <= 0:
        quantity = 1
    ent = check_available(db, user, product_code, metric, quantity)
    counter = _counter(db, user.id, product_code, ent.period_key_value)

    if metric in RESUME_METRICS:
        counter.resumes_used += quantity
    elif metric == METRIC_MINUTE:
        counter.minutes_used += quantity

    sub = active_subscription(db, user.id, product_code)
    db.add(
        UsageRecord(
            user_id=user.id,
            subscription_id=sub.id if sub else None,
            product_code=product_code,
            metric=metric,
            quantity=quantity,
            period_key=ent.period_key_value,
            reference_type=reference_type,
            reference_id=reference_id,
            meta_json=meta,
        )
    )
    if commit:
        db.commit()
    else:
        db.flush()
    return get_usage_summary(db, user, product_code)