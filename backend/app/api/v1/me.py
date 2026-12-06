"""Signed-in user's own subscription, trials and quota."""
from __future__ import annotations

from datetime import timedelta
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.db import get_db, utcnow
from app.core.deps import get_current_user
from app.core.errors import Conflict, NotFound
from app.models.billing import (
    LEDGER_TRIAL,
    METRIC_MINUTE,
    METRIC_RESUME,
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    PlanProduct,
    Product,
    Subscription,
    SubscriptionPlan,
    Trial,
    UsageRecord,
)
from app.models.identity import User
from app.services import entitlement_service
from app.services.periods import period_key
from app.services.quota import get_policy, get_usage_summary, products_for_plan

router = APIRouter(prefix="/me", tags=["Me"])

PRODUCTS = (PRODUCT_RESUME, PRODUCT_INTERVIEW)


@router.get("/usage")
def my_usage(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    return {code: get_usage_summary(db, user, code) for code in PRODUCTS}


@router.get("/entitlements")
def my_entitlements(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    return entitlement_service.user_entitlement_snapshot(db, user)


@router.get("/subscription")
def my_subscription(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    rows = db.execute(
        select(Subscription)
        .where(Subscription.user_id == user.id)
        .order_by(Subscription.current_period_end.desc())
    ).scalars().all()

    items = []
    for sub in rows:
        active = sub.status in ("active", "trial") and sub.current_period_end > utcnow()
        items.append(
            {
                "id": sub.id,
                "plan": sub.plan.name if sub.plan else None,
                "plan_slug": sub.plan.slug if sub.plan else None,
                "status": sub.status,
                "active": active,
                "source": sub.source,
                "products": sorted(products_for_plan(sub.plan)) if sub.plan else [],
                "started_at": sub.started_at.isoformat() + "Z",
                "current_period_end": sub.current_period_end.isoformat() + "Z",
                "trial_ends_at": sub.trial_ends_at.isoformat() + "Z" if sub.trial_ends_at else None,
            }
        )
    return {"items": items}


@router.post("/trial", status_code=201)
def start_trial(
    product_code: str = Query(..., pattern=f"^({PRODUCT_RESUME}|{PRODUCT_INTERVIEW})$"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """One trial per product per account — respects policy toggles and trial uniqueness."""
    policy = get_policy(db, product_code)
    if policy is not None:
        if not policy.trial_enabled:
            raise NotFound("Free trials are currently disabled for this product.")
        if policy.trial_paused:
            raise Conflict("Free trials are temporarily paused by an administrator.")

    existing = db.execute(
        select(Trial).where(Trial.user_id == user.id, Trial.product_code == product_code)
    ).scalar_one_or_none()
    if existing is not None and (policy is None or policy.trial_once_per_user):
        raise Conflict("You have already used your free trial for this product.")

    product = db.execute(
        select(Product).where(Product.code == product_code, Product.is_enabled.is_(True))
    ).scalar_one_or_none()
    if product is None:
        raise NotFound("This product is not available.")

    plans = (
        db.execute(
            select(SubscriptionPlan)
            .join(PlanProduct, PlanProduct.plan_id == SubscriptionPlan.id)
            .where(
                PlanProduct.product_id == product.id,
                SubscriptionPlan.status == "active",
                SubscriptionPlan.trial_enabled.is_(True),
            )
            .order_by(SubscriptionPlan.sort_order)
        )
        .scalars()
        .first()
    )
    if plans is None:
        raise NotFound("No trial is currently offered for this product.")

    plan: SubscriptionPlan = plans
    now = utcnow()
    duration_days = policy.trial_duration_days if policy else plan.trial_days
    resumes_limit = (
        policy.trial_resume_limit
        if (policy and policy.trial_resume_limit is not None)
        else plan.trial_resume_limit
    )
    downloads_limit = policy.trial_resume_downloads_limit if policy else None
    minutes_limit = (
        policy.trial_interview_minutes
        if (policy and policy.trial_interview_minutes is not None)
        else plan.trial_interview_minutes
    )
    ends_at = now + timedelta(days=max(duration_days, 1))

    trial = Trial(
        user_id=user.id,
        product_code=product_code,
        plan_id=plan.id,
        ends_at=ends_at,
        resumes_granted=resumes_limit,
        downloads_granted=downloads_limit,
        minutes_granted=minutes_limit,
        status="active",
    )
    db.add(trial)
    db.flush()
    db.add(
        UsageRecord(
            user_id=user.id,
            product_code=product_code,
            metric=METRIC_MINUTE if product_code == PRODUCT_INTERVIEW else METRIC_RESUME,
            quantity=(minutes_limit if product_code == PRODUCT_INTERVIEW else resumes_limit) or 0,
            period_key=period_key(),
            event_type=LEDGER_TRIAL,
            source="trial",
            reason="Self-serve trial activation",
            expires_at=ends_at,
            reference_type="trial",
            reference_id=trial.id,
        )
    )
    db.add(
        Subscription(
            user_id=user.id,
            plan_id=plan.id,
            status="trial",
            source="trial",
            started_at=now,
            current_period_start=now,
            current_period_end=ends_at,
            trial_ends_at=ends_at,
        )
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise Conflict("You have already used your free trial for this product.")

    return {
        "success": True,
        "product_code": product_code,
        "trial_ends_at": ends_at.isoformat() + "Z",
        "usage": get_usage_summary(db, user, product_code),
    }