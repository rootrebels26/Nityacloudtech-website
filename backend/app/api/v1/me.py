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
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    PlanProduct,
    Product,
    Subscription,
    SubscriptionPlan,
    Trial,
)
from app.models.identity import User
from app.services.quota import get_usage_summary, products_for_plan

router = APIRouter(prefix="/me", tags=["Me"])

PRODUCTS = (PRODUCT_RESUME, PRODUCT_INTERVIEW)


@router.get("/usage")
def my_usage(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    return {code: get_usage_summary(db, user, code) for code in PRODUCTS}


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
    """One trial per product per account — enforced by a unique constraint."""
    existing = db.execute(
        select(Trial).where(Trial.user_id == user.id, Trial.product_code == product_code)
    ).scalar_one_or_none()
    if existing is not None:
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
    ends_at = now + timedelta(days=max(plan.trial_days, 1))

    trial = Trial(
        user_id=user.id,
        product_code=product_code,
        plan_id=plan.id,
        ends_at=ends_at,
        resumes_granted=plan.trial_resume_limit,
        minutes_granted=plan.trial_interview_minutes,
        status="active",
    )
    db.add(trial)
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