"""Entitlement resolution and server-authoritative quota metering.

The client may *read* remaining quota and entitlement breakdowns, but can never
*set* or deduct balances. All quota validation, reservations, deductions, and
ledger writes happen server-side inside transactions.
"""
from __future__ import annotations

import threading
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.errors import Conflict, QuotaExceeded
from app.models.billing import (
    LEDGER_ADMIN_UNLIMITED,
    LEDGER_FREE_POLICY,
    LEDGER_USAGE,
    METRIC_MINUTE,
    METRIC_RESUME,
    METRIC_RESUME_ATS,
    METRIC_RESUME_DOWNLOAD,
    METRIC_RESUME_OPTIMIZE,
    PRODUCT_COMBO,
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    Subscription,
    SubscriptionPlan,
    Trial,
    UsageCounter,
    UsageRecord,
)
from app.models.commerce import Enrollment
from app.models.entitlement import (
    ACCESS_DISABLED,
    ACCESS_FREE_ALL,
    ACCESS_FREE_ELIGIBLE,
    ACCESS_TEMP_FREE,
    EntitlementGrant,
    ProductPolicy,
    RES_FINALIZED,
    RES_RELEASED,
    RES_RESERVED,
    UsageReservation,
)
from app.models.identity import ROLE_ADMIN, ROLE_SUPER_ADMIN, User
from app.services.periods import next_period_reset_utc, period_key

RESUME_METRICS = {METRIC_RESUME, METRIC_RESUME_OPTIMIZE}
ALL_TRACKED_METRICS = {
    METRIC_RESUME,
    METRIC_RESUME_OPTIMIZE,
    METRIC_RESUME_DOWNLOAD,
    METRIC_RESUME_ATS,
    METRIC_MINUTE,
}

# Serialize SQLite concurrent balance reservations cleanly inside the same process.
_BALANCE_LOCK = threading.RLock()


@dataclass
class Entitlement:
    product_code: str
    allowed: bool
    source: str  # "admin_unlimited" | "free_policy" | "subscription" | "trial" | "grant" | "disabled" | "none"
    plan_name: Optional[str] = None
    plan_id: Optional[int] = None
    resume_limit: Optional[int] = None
    downloads_limit: Optional[int] = None
    minutes_limit: Optional[int] = None
    period_key_value: str = ""
    expires_at: Optional[datetime] = None
    status: str = "inactive"
    is_admin_unlimited: bool = False
    is_free_mode: bool = False
    policy_mode: str = "free_trial"
    trial_id: Optional[int] = None


def is_admin_unlimited_user(user: User) -> bool:
    """Only true platform owners/admins get unlimited AI access; instructors do NOT."""
    return bool(user and user.role_code in (ROLE_SUPER_ADMIN, ROLE_ADMIN))


def plan_covers(plan: SubscriptionPlan, product_code: str) -> bool:
    codes = set(plan.product_codes)
    if PRODUCT_COMBO in codes:
        return True
    return product_code in codes


def active_subscription(db: Session, user_id: int, product_code: str) -> Optional[Subscription]:
    """Paid subscription only (excludes trial rows)."""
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
    now = utcnow()
    trial = db.execute(
        select(Trial).where(
            Trial.user_id == user_id,
            Trial.product_code == product_code,
            Trial.status == "active",
            Trial.revoked_at.is_(None),
        )
    ).scalar_one_or_none()
    if trial and trial.ends_at > now:
        return trial
    return None


def get_policy(db: Session, product_code: str) -> Optional[ProductPolicy]:
    """Return the persisted ProductPolicy, auto-restoring expired temporarily_free windows."""
    policy = db.execute(
        select(ProductPolicy).where(ProductPolicy.product_code == product_code)
    ).scalar_one_or_none()
    if policy and policy.access_mode == ACCESS_TEMP_FREE and policy.free_ends_at:
        if policy.free_ends_at <= utcnow():
            policy.access_mode = policy.previous_access_mode or "paid"
            policy.previous_access_mode = None
            db.commit()
    return policy


def _user_is_eligible_for_free(db: Session, user: User, policy: ProductPolicy) -> bool:
    rule = policy.eligible_rule or {}
    if rule.get("roles"):
        if user.role_code not in rule["roles"]:
            return False
    # Default eligibility when rule is empty or requires course enrollment:
    require_enrollment = rule.get("require_enrolled_course", True)
    if require_enrollment:
        now = utcnow()
        enrolled = db.execute(
            select(Enrollment.id).where(
                Enrollment.user_id == user.id,
                Enrollment.status == "active",
                (Enrollment.access_expires_at.is_(None)) | (Enrollment.access_expires_at > now),
            )
        ).first()
        return enrolled is not None
    return True


def _free_mode_active(db: Session, user: User, policy: Optional[ProductPolicy]) -> bool:
    if not policy:
        return False
    now = utcnow()
    if policy.access_mode == ACCESS_FREE_ALL:
        return True
    if policy.access_mode == ACCESS_TEMP_FREE:
        starts_ok = policy.free_starts_at is None or policy.free_starts_at <= now
        ends_ok = policy.free_ends_at is None or policy.free_ends_at > now
        return starts_ok and ends_ok
    if policy.access_mode == ACCESS_FREE_ELIGIBLE:
        return _user_is_eligible_for_free(db, user, policy)
    return False


def _active_grants(
    db: Session,
    user_id: int,
    product_code: str,
    metric: Optional[str] = None,
    *,
    for_update: bool = False,
) -> list[EntitlementGrant]:
    now = utcnow()
    q = (
        select(EntitlementGrant)
        .where(
            EntitlementGrant.user_id == user_id,
            EntitlementGrant.product_code == product_code,
            EntitlementGrant.revoked_at.is_(None),
            EntitlementGrant.starts_at <= now,
            EntitlementGrant.remaining > 0,
            (EntitlementGrant.expires_at.is_(None)) | (EntitlementGrant.expires_at > now),
        )
        .order_by(EntitlementGrant.expires_at.is_(None), EntitlementGrant.expires_at.asc(), EntitlementGrant.id.asc())
    )
    if metric:
        q = q.where(EntitlementGrant.metric == metric)
    if for_update:
        q = q.with_for_update()
    return list(db.execute(q).scalars().all())


def _grant_remaining_map(db: Session, user_id: int, product_code: str) -> dict[str, int]:
    totals = {METRIC_RESUME: 0, METRIC_RESUME_DOWNLOAD: 0, METRIC_MINUTE: 0}
    for grant in _active_grants(db, user_id, product_code):
        if grant.metric in totals:
            totals[grant.metric] += max(0, int(grant.remaining))
        elif grant.metric in RESUME_METRICS:
            totals[METRIC_RESUME] += max(0, int(grant.remaining))
    return totals


def _reserved_quantity(db: Session, user_id: int, product_code: str, metric: str) -> int:
    now = utcnow()
    metrics = list(RESUME_METRICS) if metric in RESUME_METRICS else [metric]
    val = db.execute(
        select(func.coalesce(func.sum(UsageReservation.quantity), 0)).where(
            UsageReservation.user_id == user_id,
            UsageReservation.product_code == product_code,
            UsageReservation.metric.in_(metrics),
            UsageReservation.status == RES_RESERVED,
            UsageReservation.expires_at > now,
        )
    ).scalar_one()
    return int(val or 0)


def resolve_entitlement(db: Session, user: User, product_code: str) -> Entitlement:
    key = period_key()
    policy = get_policy(db, product_code)
    policy_mode = policy.access_mode if policy else "free_trial"

    if is_admin_unlimited_user(user):
        return Entitlement(
            product_code=product_code,
            allowed=True,
            source="admin_unlimited",
            plan_name="Admin Unlimited",
            period_key_value=key,
            status="unlimited",
            is_admin_unlimited=True,
            policy_mode=policy_mode,
        )

    if policy and policy.access_mode == ACCESS_DISABLED:
        return Entitlement(
            product_code=product_code,
            allowed=False,
            source="disabled",
            period_key_value=key,
            status="disabled",
            policy_mode=policy_mode,
        )

    if _free_mode_active(db, user, policy):
        return Entitlement(
            product_code=product_code,
            allowed=True,
            source="free_policy",
            plan_name="Free Access" if policy and policy.access_mode != ACCESS_TEMP_FREE else "Temporarily Free",
            period_key_value=key,
            expires_at=policy.free_ends_at if policy else None,
            status="free",
            is_free_mode=True,
            policy_mode=policy_mode,
        )

    grants = _grant_remaining_map(db, user.id, product_code)

    sub = active_subscription(db, user.id, product_code)
    if sub and sub.plan:
        return Entitlement(
            product_code=product_code,
            allowed=True,
            source="subscription",
            plan_name=sub.plan.name,
            plan_id=sub.plan.id,
            resume_limit=sub.plan.resume_limit,
            downloads_limit=None,
            minutes_limit=sub.plan.interview_minutes,
            period_key_value=key,
            expires_at=sub.current_period_end,
            status=sub.status,
            policy_mode=policy_mode,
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
            downloads_limit=trial.downloads_granted,
            minutes_limit=trial.minutes_granted,
            period_key_value=key,
            expires_at=trial.ends_at,
            status="trial",
            policy_mode=policy_mode,
            trial_id=trial.id,
        )

    if sum(grants.values()) > 0:
        return Entitlement(
            product_code=product_code,
            allowed=True,
            source="grant",
            plan_name="Admin Grant",
            resume_limit=0,
            downloads_limit=0,
            minutes_limit=0,
            period_key_value=key,
            status="grant",
            policy_mode=policy_mode,
        )

    return Entitlement(
        product_code=product_code,
        allowed=False,
        source="none",
        period_key_value=key,
        status="inactive",
        policy_mode=policy_mode,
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


def _available_for_metric(
    db: Session,
    user: User,
    ent: Entitlement,
    counter: Optional[UsageCounter],
    metric: str,
) -> tuple[Optional[int], int]:
    """Return (base_remaining_or_None_if_unlimited, grant_remaining)."""
    if ent.is_admin_unlimited or ent.is_free_mode:
        return None, 0

    grants = _grant_remaining_map(db, user.id, ent.product_code)
    reserved = _reserved_quantity(db, user.id, ent.product_code, metric)

    trial_row = db.get(Trial, ent.trial_id) if (ent.source == "trial" and ent.trial_id) else None

    if metric in RESUME_METRICS:
        grant_rem = grants[METRIC_RESUME]
        if ent.source == "grant":
            return 0, max(0, grant_rem - reserved)
        if ent.resume_limit is None:
            return None, grant_rem
        used = trial_row.resumes_used if trial_row is not None else (counter.resumes_used if counter else 0)
        base_rem = max(ent.resume_limit - used, 0)
        return base_rem, max(0, grant_rem - max(0, reserved - base_rem))

    if metric == METRIC_RESUME_DOWNLOAD:
        grant_rem = grants[METRIC_RESUME_DOWNLOAD]
        if ent.source == "grant":
            return 0, max(0, grant_rem - reserved)
        if ent.downloads_limit is None:
            return None, grant_rem
        used = trial_row.downloads_used if trial_row is not None else (counter.downloads_used if counter else 0)
        base_rem = max(ent.downloads_limit - used, 0)
        return base_rem, max(0, grant_rem - max(0, reserved - base_rem))

    if metric == METRIC_MINUTE:
        grant_rem = grants[METRIC_MINUTE]
        if ent.source == "grant":
            return 0, max(0, grant_rem - reserved)
        if ent.minutes_limit is None:
            return None, grant_rem
        used = trial_row.minutes_used if trial_row is not None else (counter.minutes_used if counter else 0)
        base_rem = max(ent.minutes_limit - used, 0)
        return base_rem, max(0, grant_rem - max(0, reserved - base_rem))

    return None, 0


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

    trial_row = db.get(Trial, ent.trial_id) if (ent.source == "trial" and ent.trial_id) else None
    resumes_used = trial_row.resumes_used if trial_row is not None else (counter.resumes_used if counter else 0)
    downloads_used = trial_row.downloads_used if trial_row is not None else (counter.downloads_used if counter else 0)
    minutes_used = trial_row.minutes_used if trial_row is not None else (counter.minutes_used if counter else 0)

    grants = _grant_remaining_map(db, user.id, product_code) if not ent.is_admin_unlimited else {
        METRIC_RESUME: 0,
        METRIC_RESUME_DOWNLOAD: 0,
        METRIC_MINUTE: 0,
    }

    if ent.is_admin_unlimited or ent.is_free_mode:
        resumes_remaining = None
        downloads_remaining = None
        minutes_remaining = None
    else:
        if ent.resume_limit is not None:
            resumes_remaining = max(ent.resume_limit - resumes_used, 0) + grants[METRIC_RESUME]
        elif grants[METRIC_RESUME] > 0:
            resumes_remaining = grants[METRIC_RESUME]
        else:
            resumes_remaining = None if ent.allowed else 0

        if ent.downloads_limit is not None:
            downloads_remaining = max(ent.downloads_limit - downloads_used, 0) + grants[METRIC_RESUME_DOWNLOAD]
        elif grants[METRIC_RESUME_DOWNLOAD] > 0:
            downloads_remaining = grants[METRIC_RESUME_DOWNLOAD]
        else:
            downloads_remaining = None if ent.allowed else 0

        if ent.minutes_limit is not None:
            minutes_remaining = max(ent.minutes_limit - minutes_used, 0) + grants[METRIC_MINUTE]
        elif grants[METRIC_MINUTE] > 0:
            minutes_remaining = grants[METRIC_MINUTE]
        else:
            minutes_remaining = None if ent.allowed else 0

    return {
        "product_code": product_code,
        "allowed": ent.allowed,
        "plan": ent.plan_name,
        "source": ent.source,
        "status": ent.status,
        "policy_mode": ent.policy_mode,
        "is_admin_unlimited": ent.is_admin_unlimited,
        "is_free_mode": ent.is_free_mode,
        "period": key,
        "resets_on": next_period_reset_utc().isoformat() + "Z",
        "expires_at": ent.expires_at.isoformat() + "Z" if ent.expires_at else None,
        "resumes_used": resumes_used,
        "resumes_limit": ent.resume_limit,
        "resumes_granted_remaining": grants[METRIC_RESUME],
        "resumes_remaining": resumes_remaining,
        "downloads_used": downloads_used,
        "downloads_limit": ent.downloads_limit,
        "downloads_granted_remaining": grants[METRIC_RESUME_DOWNLOAD],
        "downloads_remaining": downloads_remaining,
        "minutes_used": minutes_used,
        "minutes_limit": ent.minutes_limit,
        "minutes_granted_remaining": grants[METRIC_MINUTE],
        "minutes_remaining": minutes_remaining,
    }


def _raise_exceeded(ent: Entitlement, metric: str, remaining: Optional[int]) -> None:
    if ent.source == "disabled":
        raise QuotaExceeded(
            "This AI product is currently disabled by administrator policy.",
            details={"product_code": ent.product_code, "metric": metric, "remaining": 0},
        )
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
    if ent.is_admin_unlimited:
        return ent
    if not ent.allowed:
        if ent.source == "disabled":
            _raise_exceeded(ent, metric, 0)
        raise QuotaExceeded(
            "You need an active plan, trial, or grant to use this feature.",
            details={"product_code": product_code, "upgrade_url": "/pricing"},
        )
    if ent.is_free_mode:
        return ent

    counter = db.execute(
        select(UsageCounter).where(
            UsageCounter.user_id == user.id,
            UsageCounter.product_code == product_code,
            UsageCounter.period_key == ent.period_key_value,
        )
    ).scalar_one_or_none()

    base_rem, grant_rem = _available_for_metric(db, user, ent, counter, metric)
    if base_rem is not None:
        total_rem = base_rem + grant_rem
        if total_rem < quantity:
            _raise_exceeded(ent, metric, total_rem)
    return ent


def _deduct_from_grants(
    db: Session,
    user_id: int,
    product_code: str,
    metric: str,
    needed: int,
) -> list[tuple[int, int]]:
    """Deduct `needed` units FIFO by earliest expiry from active EntitlementGrants."""
    target_metrics = list(RESUME_METRICS) if metric in RESUME_METRICS else [metric]
    now = utcnow()
    grants = db.execute(
        select(EntitlementGrant)
        .where(
            EntitlementGrant.user_id == user_id,
            EntitlementGrant.product_code == product_code,
            EntitlementGrant.metric.in_(target_metrics),
            EntitlementGrant.revoked_at.is_(None),
            EntitlementGrant.starts_at <= now,
            EntitlementGrant.remaining > 0,
            (EntitlementGrant.expires_at.is_(None)) | (EntitlementGrant.expires_at > now),
        )
        .order_by(EntitlementGrant.expires_at.is_(None), EntitlementGrant.expires_at.asc(), EntitlementGrant.id.asc())
        .with_for_update()
    ).scalars().all()

    deducted: list[tuple[int, int]] = []
    left = needed
    for g in grants:
        if left <= 0:
            break
        take = min(int(g.remaining), left)
        g.remaining = max(0, int(g.remaining) - take)
        deducted.append((g.id, take))
        left -= take
    if left > 0:
        raise QuotaExceeded(
            "Insufficient granted balance for this action.",
            details={"product_code": product_code, "metric": metric, "remaining": needed - left},
        )
    return deducted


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
    idempotency_key: Optional[str] = None,
) -> dict:
    """Atomically consume quota: check, deduct base or grant FIFO, append ledger, bump counter."""
    if quantity <= 0:
        quantity = 1

    with _BALANCE_LOCK:
        if idempotency_key:
            existing_ledger = db.execute(
                select(UsageRecord).where(
                    UsageRecord.user_id == user.id,
                    UsageRecord.idempotency_key == idempotency_key,
                )
            ).scalar_one_or_none()
            if existing_ledger is not None:
                return get_usage_summary(db, user, product_code)

        ent = check_available(db, user, product_code, metric, quantity)

        # Admin Unlimited: NEVER decrement counters or balances; record audit analytics only.
        if ent.is_admin_unlimited:
            audit_meta = dict(meta or {})
            audit_meta["admin_unlimited"] = True
            db.add(
                UsageRecord(
                    user_id=user.id,
                    product_code=product_code,
                    metric=metric,
                    quantity=0,
                    period_key=ent.period_key_value,
                    event_type=LEDGER_ADMIN_UNLIMITED,
                    source="admin_unlimited",
                    reason="Platform administrator unlimited access (no quota deducted)",
                    created_by_user_id=user.id,
                    idempotency_key=idempotency_key,
                    reference_type=reference_type,
                    reference_id=reference_id,
                    meta_json=audit_meta,
                )
            )
            if commit:
                db.commit()
            else:
                db.flush()
            return get_usage_summary(db, user, product_code)

        # Free mode: log free usage event cleanly without burning paid balance or grants.
        if ent.is_free_mode:
            db.add(
                UsageRecord(
                    user_id=user.id,
                    product_code=product_code,
                    metric=metric,
                    quantity=quantity,
                    period_key=ent.period_key_value,
                    event_type=LEDGER_FREE_POLICY,
                    source="free_policy",
                    reason=f"Free policy access ({ent.policy_mode})",
                    idempotency_key=idempotency_key,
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

        counter = _counter(db, user.id, product_code, ent.period_key_value)
        base_rem, _ = _available_for_metric(db, user, ent, counter, metric)

        from_base = quantity if (base_rem is None or base_rem >= quantity) else base_rem
        from_grants = quantity - from_base

        if from_base > 0:
            if metric in RESUME_METRICS:
                counter.resumes_used += from_base
                if metric == METRIC_RESUME_OPTIMIZE:
                    counter.optimizations_used += from_base
            elif metric == METRIC_RESUME_DOWNLOAD:
                counter.downloads_used += from_base
            elif metric == METRIC_MINUTE:
                counter.minutes_used += from_base

            # Keep Trial row usage mirror synchronized
            if ent.source == "trial" and ent.trial_id:
                trial_row = db.get(Trial, ent.trial_id)
                if trial_row:
                    if metric in RESUME_METRICS:
                        trial_row.resumes_used += from_base
                    elif metric == METRIC_RESUME_DOWNLOAD:
                        trial_row.downloads_used += from_base
                    elif metric == METRIC_MINUTE:
                        trial_row.minutes_used += from_base

        grant_allocations: list[tuple[int, int]] = []
        if from_grants > 0:
            grant_allocations = _deduct_from_grants(db, user.id, product_code, metric, from_grants)

        sub = active_subscription(db, user.id, product_code)
        usage_meta = dict(meta or {})
        if grant_allocations:
            usage_meta["grant_allocations"] = [
                {"grant_id": gid, "qty": qty} for gid, qty in grant_allocations
            ]

        db.add(
            UsageRecord(
                user_id=user.id,
                subscription_id=sub.id if sub else None,
                product_code=product_code,
                metric=metric,
                quantity=quantity,
                period_key=ent.period_key_value,
                event_type=LEDGER_USAGE,
                source="grant" if from_base == 0 and from_grants > 0 else ent.source,
                idempotency_key=idempotency_key,
                reference_type=reference_type,
                reference_id=reference_id,
                meta_json=usage_meta or None,
            )
        )
        if commit:
            db.commit()
        else:
            db.flush()
        return get_usage_summary(db, user, product_code)


def reserve_usage(
    db: Session,
    user: User,
    product_code: str,
    metric: str,
    *,
    quantity: int = 1,
    idempotency_key: str,
    reference_type: Optional[str] = None,
    reference_id: Optional[int] = None,
    ttl_seconds: int = 300,
) -> UsageReservation:
    """Create an idempotent, concurrency-safe pre-execution reservation."""
    qty = max(1, int(quantity))
    with _BALANCE_LOCK:
        existing = db.execute(
            select(UsageReservation).where(UsageReservation.idempotency_key == idempotency_key)
        ).scalar_one_or_none()
        if existing is not None:
            if existing.user_id != user.id:
                raise Conflict("Reservation idempotency key belongs to another account.")
            return existing

        ent = check_available(db, user, product_code, metric, qty)
        res = UsageReservation(
            idempotency_key=idempotency_key,
            user_id=user.id,
            product_code=product_code,
            metric=metric,
            quantity=0 if ent.is_admin_unlimited else qty,
            source=ent.source,
            status=RES_RESERVED,
            reference_type=reference_type,
            reference_id=reference_id,
            expires_at=utcnow() + timedelta(seconds=ttl_seconds),
        )
        db.add(res)
        db.commit()
        db.refresh(res)
        return res


def finalize_reservation(
    db: Session,
    user: User,
    idempotency_key: str,
    *,
    actual_quantity: Optional[int] = None,
    meta: Optional[dict] = None,
) -> dict:
    """Finalize an active reservation into a single immutable debit (idempotent)."""
    with _BALANCE_LOCK:
        res = db.execute(
            select(UsageReservation)
            .where(UsageReservation.idempotency_key == idempotency_key)
            .with_for_update()
        ).scalar_one_or_none()
        if res is None or res.user_id != user.id:
            raise Conflict("Usage reservation not found.")
        if res.status == RES_FINALIZED:
            return get_usage_summary(db, user, res.product_code)
        if res.status == RES_RELEASED:
            raise Conflict("Cannot finalize a released usage reservation.")

        res.status = RES_FINALIZED
        res.finalized_at = utcnow()
        db.flush()
        qty = res.quantity if actual_quantity is None else max(1, int(actual_quantity))
        return consume(
            db,
            user,
            res.product_code,
            res.metric,
            qty,
            reference_type=res.reference_type,
            reference_id=res.reference_id,
            meta=meta,
            commit=True,
            idempotency_key=f"res-finalize:{res.id}",
        )


def release_reservation(db: Session, user: User, idempotency_key: str) -> None:
    """Release a reservation cleanly if the upstream AI task failed."""
    with _BALANCE_LOCK:
        res = db.execute(
            select(UsageReservation).where(UsageReservation.idempotency_key == idempotency_key)
        ).scalar_one_or_none()
        if res and res.user_id == user.id and res.status == RES_RESERVED:
            res.status = RES_RELEASED
            res.finalized_at = utcnow()
            db.commit()
