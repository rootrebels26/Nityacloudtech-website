"""Unified Admin & Student service for AI product policies, trials, grants, and immutable ledger."""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.core.db import utcnow
from app.core.errors import Conflict, NotFound, ValidationError
from app.models.billing import (
    LEDGER_ADMIN_GRANT,
    LEDGER_REVOCATION,
    LEDGER_TRIAL,
    METRIC_MINUTE,
    METRIC_RESUME,
    METRIC_RESUME_DOWNLOAD,
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    PlanProduct,
    Product,
    SubscriptionPlan,
    Trial,
    UsageRecord,
)
from app.models.entitlement import (
    ACCESS_FREE_TRIAL,
    ACCESS_MODES,
    ACCESS_TEMP_FREE,
    EntitlementGrant,
    ProductPolicy,
)
from app.models.identity import AdminActivityLog, User
from app.models.lms import StudentNotification
from app.services.periods import period_key
from app.services.quota import get_policy, get_usage_summary

VALID_PRODUCTS = (PRODUCT_RESUME, PRODUCT_INTERVIEW)
VALID_METRICS = (METRIC_RESUME, METRIC_RESUME_DOWNLOAD, METRIC_MINUTE)


def _audit(
    db: Session,
    actor: User,
    action: str,
    target_type: str,
    target_id: int,
    details: dict,
) -> None:
    db.add(
        AdminActivityLog(
            actor_user_id=actor.id,
            action=action,
            entity_type=target_type,
            entity_id=str(target_id),
            after_json=details,
        )
    )


def policy_payload(db: Session, product_code: str) -> dict:
    policy = get_policy(db, product_code)
    product = db.execute(select(Product).where(Product.code == product_code)).scalar_one_or_none()
    if policy is None:
        return {
            "product_code": product_code,
            "product_name": product.name if product else product_code.replace("_", " ").title(),
            "access_mode": ACCESS_FREE_TRIAL,
            "previous_access_mode": None,
            "free_starts_at": None,
            "free_ends_at": None,
            "trial_enabled": True,
            "trial_paused": False,
            "trial_duration_days": 7,
            "trial_resume_limit": 3,
            "trial_resume_downloads_limit": 3,
            "trial_interview_minutes": 15,
            "trial_once_per_user": True,
            "eligible_rule": {"require_enrolled_course": True},
            "note": None,
            "persisted": False,
        }
    return {
        "product_code": policy.product_code,
        "product_name": product.name if product else product_code.replace("_", " ").title(),
        "access_mode": policy.access_mode,
        "previous_access_mode": policy.previous_access_mode,
        "free_starts_at": policy.free_starts_at.isoformat() + "Z" if policy.free_starts_at else None,
        "free_ends_at": policy.free_ends_at.isoformat() + "Z" if policy.free_ends_at else None,
        "trial_enabled": policy.trial_enabled,
        "trial_paused": policy.trial_paused,
        "trial_duration_days": policy.trial_duration_days,
        "trial_resume_limit": policy.trial_resume_limit,
        "trial_resume_downloads_limit": policy.trial_resume_downloads_limit,
        "trial_interview_minutes": policy.trial_interview_minutes,
        "trial_once_per_user": policy.trial_once_per_user,
        "eligible_rule": policy.eligible_rule or {"require_enrolled_course": True},
        "note": policy.note,
        "updated_at": policy.updated_at.isoformat() + "Z" if policy.updated_at else None,
        "persisted": True,
    }


def upsert_policy(
    db: Session,
    admin_user: User,
    product_code: str,
    *,
    access_mode: Optional[str] = None,
    free_starts_at: Optional[datetime] = None,
    free_ends_at: Optional[datetime] = None,
    trial_enabled: Optional[bool] = None,
    trial_paused: Optional[bool] = None,
    trial_duration_days: Optional[int] = None,
    trial_resume_limit: Optional[int] = None,
    trial_resume_downloads_limit: Optional[int] = None,
    trial_interview_minutes: Optional[int] = None,
    trial_once_per_user: Optional[bool] = None,
    eligible_rule: Optional[dict] = None,
    note: Optional[str] = None,
) -> dict:
    if product_code not in VALID_PRODUCTS:
        raise ValidationError("Invalid product_code.")
    if access_mode is not None and access_mode not in ACCESS_MODES:
        raise ValidationError(f"Invalid access_mode. Allowed: {', '.join(ACCESS_MODES)}")
    if free_starts_at and free_ends_at and free_ends_at <= free_starts_at:
        raise ValidationError("Free mode end date must be after start date.")
    if access_mode == ACCESS_TEMP_FREE and free_ends_at is None:
        raise ValidationError("Temporarily free mode requires an end date/time.")

    policy = db.execute(
        select(ProductPolicy).where(ProductPolicy.product_code == product_code)
    ).scalar_one_or_none()
    if policy is None:
        policy = ProductPolicy(product_code=product_code, access_mode=ACCESS_FREE_TRIAL)
        db.add(policy)
        db.flush()

    if access_mode is not None and access_mode != policy.access_mode:
        if access_mode in ("free_for_all", "temporarily_free", "free_for_eligible", "disabled"):
            if policy.access_mode in ("paid", "free_trial"):
                policy.previous_access_mode = policy.access_mode
        elif access_mode in ("paid", "free_trial"):
            policy.previous_access_mode = None
        policy.access_mode = access_mode

    if free_starts_at is not None:
        policy.free_starts_at = free_starts_at
    if free_ends_at is not None:
        policy.free_ends_at = free_ends_at
    if trial_enabled is not None:
        policy.trial_enabled = trial_enabled
    if trial_paused is not None:
        policy.trial_paused = trial_paused
    if trial_duration_days is not None:
        policy.trial_duration_days = max(1, min(365, trial_duration_days))
    if trial_resume_limit is not None:
        policy.trial_resume_limit = max(0, trial_resume_limit)
    if trial_resume_downloads_limit is not None:
        policy.trial_resume_downloads_limit = max(0, trial_resume_downloads_limit)
    if trial_interview_minutes is not None:
        policy.trial_interview_minutes = max(0, trial_interview_minutes)
    if trial_once_per_user is not None:
        policy.trial_once_per_user = trial_once_per_user
    if eligible_rule is not None:
        policy.eligible_rule = eligible_rule
    if note is not None:
        policy.note = note.strip()[:255] if note else None
    policy.updated_by_user_id = admin_user.id

    _audit(
        db,
        admin_user,
        "product_policy.update",
        "product_policy",
        policy.id,
        {"product_code": product_code, "access_mode": policy.access_mode, "note": policy.note},
    )
    db.commit()
    return policy_payload(db, product_code)


def issue_grant(
    db: Session,
    admin_user: User,
    *,
    user_id: int,
    product_code: str,
    metric: str,
    quantity: int,
    reason: str,
    starts_at: Optional[datetime] = None,
    expires_at: Optional[datetime] = None,
    revocable: bool = True,
    grant_type: str = "admin_grant",
) -> dict:
    if product_code not in VALID_PRODUCTS:
        raise ValidationError("Invalid product_code.")
    if metric not in VALID_METRICS:
        raise ValidationError("Invalid metric.")
    if quantity <= 0 or quantity > 10000:
        raise ValidationError("Grant quantity must be between 1 and 10,000.")
    clean_reason = (reason or "").strip()
    if len(clean_reason) < 3:
        raise ValidationError("Provide a clear reason (at least 3 characters) for audit records.")
    if product_code == PRODUCT_INTERVIEW and metric != METRIC_MINUTE:
        raise ValidationError("Interview Coach grants must use metric 'interview_minute'.")
    if product_code == PRODUCT_RESUME and metric == METRIC_MINUTE:
        raise ValidationError("Resume Builder grants must use 'resume_generated' or 'resume_download'.")

    target_user = db.get(User, user_id)
    if target_user is None:
        raise NotFound("Target student account not found.")

    start = starts_at or utcnow()
    if expires_at and expires_at <= start:
        raise ValidationError("Expiry time must be after start time.")

    grant = EntitlementGrant(
        user_id=user_id,
        product_code=product_code,
        metric=metric,
        quantity=quantity,
        remaining=quantity,
        grant_type=grant_type,
        reason=clean_reason[:255],
        granted_by_user_id=admin_user.id,
        starts_at=start,
        expires_at=expires_at,
        revocable=revocable,
    )
    db.add(grant)
    db.flush()

    db.add(
        UsageRecord(
            user_id=user_id,
            product_code=product_code,
            metric=metric,
            quantity=quantity,
            period_key=period_key(),
            event_type=LEDGER_ADMIN_GRANT,
            source="grant",
            reason=clean_reason[:255],
            created_by_user_id=admin_user.id,
            expires_at=expires_at,
            reference_type="entitlement_grant",
            reference_id=grant.id,
            meta_json={"grant_type": grant_type, "revocable": revocable},
        )
    )
    db.add(
        StudentNotification(
            user_id=user_id,
            kind="grant",
            title="New AI credits granted",
            body=f"An administrator granted +{quantity} ({metric.replace('_', ' ')}) for {product_code.replace('_', ' ').title()}. Reason: {clean_reason}",
            link_url="/dashboard/billing",
        )
    )
    _audit(
        db,
        admin_user,
        "entitlement.grant",
        "entitlement_grant",
        grant.id,
        {"user_id": user_id, "product_code": product_code, "metric": metric, "quantity": quantity, "reason": clean_reason},
    )
    db.commit()
    db.refresh(grant)
    return _grant_dict(grant)


def revoke_grant(
    db: Session,
    admin_user: User,
    grant_id: int,
    *,
    reason: str,
) -> dict:
    grant = db.get(EntitlementGrant, grant_id)
    if grant is None:
        raise NotFound("Entitlement grant not found.")
    if grant.revoked_at is not None:
        raise Conflict("Grant is already revoked.")
    if not grant.revocable:
        raise ValidationError("This grant is marked non-revocable.")
    clean_reason = (reason or "").strip() or "Revoked by administrator"

    unspent = grant.remaining
    grant.remaining = 0
    grant.revoked_at = utcnow()
    grant.revoked_by_user_id = admin_user.id
    grant.revoke_reason = clean_reason[:255]

    db.add(
        UsageRecord(
            user_id=grant.user_id,
            product_code=grant.product_code,
            metric=grant.metric,
            quantity=-unspent,
            period_key=period_key(),
            event_type=LEDGER_REVOCATION,
            source="grant",
            reason=clean_reason[:255],
            created_by_user_id=admin_user.id,
            reference_type="entitlement_grant",
            reference_id=grant.id,
        )
    )
    db.add(
        StudentNotification(
            user_id=grant.user_id,
            kind="grant",
            title="AI grant updated",
            body=f"A granted balance ({grant.metric.replace('_', ' ')}) was revoked. Reason: {clean_reason}",
            link_url="/dashboard/billing",
        )
    )
    _audit(
        db,
        admin_user,
        "entitlement.revoke",
        "entitlement_grant",
        grant.id,
        {"user_id": grant.user_id, "unspent_removed": unspent, "reason": clean_reason},
    )
    db.commit()
    db.refresh(grant)
    return _grant_dict(grant)


def admin_grant_trial(
    db: Session,
    admin_user: User,
    *,
    user_id: int,
    product_code: str,
    duration_days: int,
    resumes_granted: Optional[int],
    downloads_granted: Optional[int],
    minutes_granted: Optional[int],
    reason: str,
) -> dict:
    from datetime import timedelta

    if product_code not in VALID_PRODUCTS:
        raise ValidationError("Invalid product_code.")
    user = db.get(User, user_id)
    if user is None:
        raise NotFound("User not found.")

    plan = (
        db.execute(
            select(SubscriptionPlan)
            .join(PlanProduct, PlanProduct.plan_id == SubscriptionPlan.id)
            .join(Product, Product.id == PlanProduct.product_id)
            .where(Product.code == product_code)
            .order_by(SubscriptionPlan.id)
        )
        .scalars()
        .first()
    )
    if plan is None:
        plan = db.execute(select(SubscriptionPlan).order_by(SubscriptionPlan.id)).scalars().first()
    if plan is None:
        raise ValidationError("Create at least one subscription plan before manually granting trials.")

    now = utcnow()
    ends = now + timedelta(days=max(1, min(365, duration_days)))
    existing = db.execute(
        select(Trial).where(Trial.user_id == user_id, Trial.product_code == product_code)
    ).scalar_one_or_none()
    if existing is None:
        trial = Trial(
            user_id=user_id,
            product_code=product_code,
            plan_id=plan.id,
            started_at=now,
            ends_at=ends,
            resumes_granted=resumes_granted,
            downloads_granted=downloads_granted,
            minutes_granted=minutes_granted,
            granted_by_user_id=admin_user.id,
            status="active",
        )
        db.add(trial)
        db.flush()
    else:
        existing.started_at = now
        existing.ends_at = ends
        existing.resumes_granted = resumes_granted
        existing.downloads_granted = downloads_granted
        existing.minutes_granted = minutes_granted
        existing.resumes_used = 0
        existing.downloads_used = 0
        existing.minutes_used = 0
        existing.revoked_at = None
        existing.revoke_reason = None
        existing.granted_by_user_id = admin_user.id
        existing.status = "active"
        trial = existing

    db.add(
        UsageRecord(
            user_id=user_id,
            product_code=product_code,
            metric=METRIC_MINUTE if product_code == PRODUCT_INTERVIEW else METRIC_RESUME,
            quantity=(minutes_granted if product_code == PRODUCT_INTERVIEW else resumes_granted) or 0,
            period_key=period_key(),
            event_type=LEDGER_TRIAL,
            source="trial",
            reason=(reason or "Admin manual trial grant")[:255],
            created_by_user_id=admin_user.id,
            expires_at=ends,
            reference_type="trial",
            reference_id=trial.id,
        )
    )
    _audit(
        db,
        admin_user,
        "trial.grant",
        "trial",
        trial.id,
        {"user_id": user_id, "product_code": product_code, "days": duration_days, "reason": reason},
    )
    db.commit()
    return {
        "id": trial.id,
        "user_id": trial.user_id,
        "product_code": trial.product_code,
        "status": trial.status,
        "ends_at": trial.ends_at.isoformat() + "Z",
        "resumes_granted": trial.resumes_granted,
        "downloads_granted": trial.downloads_granted,
        "minutes_granted": trial.minutes_granted,
    }


def admin_revoke_trial(db: Session, admin_user: User, trial_id: int, reason: str) -> dict:
    trial = db.get(Trial, trial_id)
    if trial is None:
        raise NotFound("Trial not found.")
    trial.status = "revoked"
    trial.revoked_at = utcnow()
    trial.revoke_reason = (reason or "Revoked by administrator")[:255]
    db.add(
        UsageRecord(
            user_id=trial.user_id,
            product_code=trial.product_code,
            metric=METRIC_MINUTE if trial.product_code == PRODUCT_INTERVIEW else METRIC_RESUME,
            quantity=0,
            period_key=period_key(),
            event_type=LEDGER_REVOCATION,
            source="trial",
            reason=trial.revoke_reason,
            created_by_user_id=admin_user.id,
            reference_type="trial",
            reference_id=trial.id,
        )
    )
    _audit(
        db,
        admin_user,
        "trial.revoke",
        "trial",
        trial.id,
        {"user_id": trial.user_id, "reason": trial.revoke_reason},
    )
    db.commit()
    return {"id": trial.id, "status": trial.status}


def _grant_dict(g: EntitlementGrant) -> dict:
    now = utcnow()
    is_expired = bool(g.expires_at and g.expires_at <= now)
    return {
        "id": g.id,
        "user_id": g.user_id,
        "product_code": g.product_code,
        "metric": g.metric,
        "quantity": g.quantity,
        "remaining": g.remaining,
        "grant_type": g.grant_type,
        "reason": g.reason,
        "revocable": g.revocable,
        "is_active": g.revoked_at is None and not is_expired and g.remaining > 0,
        "starts_at": g.starts_at.isoformat() + "Z",
        "expires_at": g.expires_at.isoformat() + "Z" if g.expires_at else None,
        "revoked_at": g.revoked_at.isoformat() + "Z" if g.revoked_at else None,
        "revoke_reason": g.revoke_reason,
        "created_at": g.created_at.isoformat() + "Z",
    }


def _ledger_dict(r: UsageRecord) -> dict:
    return {
        "id": r.id,
        "user_id": r.user_id,
        "product_code": r.product_code,
        "metric": r.metric,
        "quantity": r.quantity,
        "event_type": r.event_type,
        "source": r.source,
        "reason": r.reason,
        "period_key": r.period_key,
        "expires_at": r.expires_at.isoformat() + "Z" if r.expires_at else None,
        "created_at": r.created_at.isoformat() + "Z",
    }


def user_entitlement_snapshot(db: Session, user: User, *, limit_ledger: int = 30) -> dict:
    grants = db.execute(
        select(EntitlementGrant)
        .where(EntitlementGrant.user_id == user.id)
        .order_by(desc(EntitlementGrant.created_at))
        .limit(50)
    ).scalars().all()
    ledger = db.execute(
        select(UsageRecord)
        .where(UsageRecord.user_id == user.id)
        .order_by(desc(UsageRecord.created_at))
        .limit(limit_ledger)
    ).scalars().all()
    trials = db.execute(select(Trial).where(Trial.user_id == user.id)).scalars().all()

    return {
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role_code,
        },
        "products": {code: get_usage_summary(db, user, code) for code in VALID_PRODUCTS},
        "policies": {code: policy_payload(db, code) for code in VALID_PRODUCTS},
        "grants": [_grant_dict(g) for g in grants],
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
            }
            for t in trials
        ],
        "ledger": [_ledger_dict(r) for r in ledger],
    }
