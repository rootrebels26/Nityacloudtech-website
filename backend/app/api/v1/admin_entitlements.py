"""Admin-only AI Product Policies, Free-Mode Toggles, Trial Control, Grants & Ledger."""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import desc, or_, select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_admin
from app.models.billing import (
    METRIC_MINUTE,
    METRIC_RESUME,
    METRIC_RESUME_DOWNLOAD,
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    UsageRecord,
)
from app.models.entitlement import ACCESS_MODES, EntitlementGrant
from app.models.identity import ROLE_USER, Role, User
from app.services import entitlement_service, quota

router = APIRouter(
    prefix="/admin/ai-products",
    tags=["Admin AI Products"],
    dependencies=[Depends(require_admin)],
)


class PolicyUpdateRequest(BaseModel):
    access_mode: Optional[str] = Field(default=None)
    free_starts_at: Optional[datetime] = None
    free_ends_at: Optional[datetime] = None
    trial_enabled: Optional[bool] = None
    trial_paused: Optional[bool] = None
    trial_duration_days: Optional[int] = Field(default=None, ge=1, le=365)
    trial_resume_limit: Optional[int] = Field(default=None, ge=0, le=5000)
    trial_resume_downloads_limit: Optional[int] = Field(default=None, ge=0, le=5000)
    trial_interview_minutes: Optional[int] = Field(default=None, ge=0, le=10000)
    trial_once_per_user: Optional[bool] = None
    eligible_rule: Optional[dict] = None
    note: Optional[str] = Field(default=None, max_length=255)


class GrantCreateRequest(BaseModel):
    user_id: int = Field(ge=1)
    product_code: str = Field(pattern=f"^({PRODUCT_RESUME}|{PRODUCT_INTERVIEW})$")
    metric: str = Field(
        pattern=f"^({METRIC_RESUME}|{METRIC_RESUME_DOWNLOAD}|{METRIC_MINUTE})$"
    )
    quantity: int = Field(ge=1, le=10000)
    reason: str = Field(min_length=3, max_length=255)
    starts_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    revocable: bool = True
    grant_type: str = Field(
        default="admin_grant",
        pattern="^(admin_grant|bonus|trial_override|correction)$",
    )


class GrantRevokeRequest(BaseModel):
    reason: str = Field(min_length=2, max_length=255)


class ManualTrialRequest(BaseModel):
    user_id: int = Field(ge=1)
    product_code: str = Field(pattern=f"^({PRODUCT_RESUME}|{PRODUCT_INTERVIEW})$")
    duration_days: int = Field(default=7, ge=1, le=365)
    resumes_granted: Optional[int] = Field(default=None, ge=0, le=5000)
    downloads_granted: Optional[int] = Field(default=None, ge=0, le=5000)
    minutes_granted: Optional[int] = Field(default=None, ge=0, le=10000)
    reason: str = Field(min_length=3, max_length=255)


@router.get("/policies")
def list_policies(db: Session = Depends(get_db)) -> dict:
    return {
        "access_modes": list(ACCESS_MODES),
        "items": [
            entitlement_service.policy_payload(db, PRODUCT_RESUME),
            entitlement_service.policy_payload(db, PRODUCT_INTERVIEW),
        ],
    }


@router.patch("/policies/{product_code}")
def update_policy(
    product_code: str,
    payload: PolicyUpdateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    updated = entitlement_service.upsert_policy(
        db,
        admin,
        product_code,
        access_mode=payload.access_mode,
        free_starts_at=payload.free_starts_at,
        free_ends_at=payload.free_ends_at,
        trial_enabled=payload.trial_enabled,
        trial_paused=payload.trial_paused,
        trial_duration_days=payload.trial_duration_days,
        trial_resume_limit=payload.trial_resume_limit,
        trial_resume_downloads_limit=payload.trial_resume_downloads_limit,
        trial_interview_minutes=payload.trial_interview_minutes,
        trial_once_per_user=payload.trial_once_per_user,
        eligible_rule=payload.eligible_rule,
        note=payload.note,
    )
    return {"policy": updated}


@router.get("/balances")
def list_user_balances(
    q: Optional[str] = Query(default=None, max_length=120),
    limit: int = Query(default=40, ge=1, le=200),
    db: Session = Depends(get_db),
) -> dict:
    stmt = (
        select(User)
        .join(Role, Role.id == User.role_id)
        .where(Role.code.in_((ROLE_USER, "INSTRUCTOR")))
        .order_by(desc(User.created_at))
        .limit(limit)
    )
    if q and q.strip():
        needle = f"%{q.strip()}%"
        stmt = stmt.where(or_(User.email.ilike(needle), User.full_name.ilike(needle)))
    users = db.execute(stmt).scalars().all()

    items = []
    for u in users:
        items.append(
            {
                "id": u.id,
                "email": u.email,
                "full_name": u.full_name,
                "role": u.role_code,
                "resume": quota.get_usage_summary(db, u, PRODUCT_RESUME),
                "interview": quota.get_usage_summary(db, u, PRODUCT_INTERVIEW),
            }
        )
    return {"items": items}


@router.get("/balances/{user_id}")
def get_user_balance_detail(
    user_id: int, db: Session = Depends(get_db)
) -> dict:
    user = db.get(User, user_id)
    if user is None:
        from app.core.errors import NotFound

        raise NotFound("User not found.")
    return entitlement_service.user_entitlement_snapshot(db, user, limit_ledger=50)


@router.post("/grants", status_code=201)
def create_grant(
    payload: GrantCreateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    grant = entitlement_service.issue_grant(
        db,
        admin,
        user_id=payload.user_id,
        product_code=payload.product_code,
        metric=payload.metric,
        quantity=payload.quantity,
        reason=payload.reason,
        starts_at=payload.starts_at,
        expires_at=payload.expires_at,
        revocable=payload.revocable,
        grant_type=payload.grant_type,
    )
    target = db.get(User, payload.user_id)
    return {
        "grant": grant,
        "summary": quota.get_usage_summary(db, target, payload.product_code) if target else None,
    }


@router.get("/grants")
def list_grants(
    user_id: Optional[int] = Query(default=None, ge=1),
    limit: int = Query(default=80, ge=1, le=200),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(EntitlementGrant).order_by(desc(EntitlementGrant.created_at)).limit(limit)
    if user_id:
        stmt = stmt.where(EntitlementGrant.user_id == user_id)
    rows = db.execute(stmt).scalars().all()
    user_ids = {r.user_id for r in rows}
    users = (
        {
            u.id: u
            for u in db.execute(select(User).where(User.id.in_(user_ids))).scalars().all()
        }
        if user_ids
        else {}
    )
    return {
        "items": [
            {
                **entitlement_service._grant_dict(g),
                "user_email": users[g.user_id].email if g.user_id in users else None,
                "user_name": users[g.user_id].full_name if g.user_id in users else None,
            }
            for g in rows
        ]
    }


@router.post("/grants/{grant_id}/revoke")
def revoke_grant(
    grant_id: int,
    payload: GrantRevokeRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    grant = entitlement_service.revoke_grant(db, admin, grant_id, reason=payload.reason)
    return {"grant": grant}


@router.post("/trials/grant", status_code=201)
def grant_manual_trial(
    payload: ManualTrialRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    trial = entitlement_service.admin_grant_trial(
        db,
        admin,
        user_id=payload.user_id,
        product_code=payload.product_code,
        duration_days=payload.duration_days,
        resumes_granted=payload.resumes_granted,
        downloads_granted=payload.downloads_granted,
        minutes_granted=payload.minutes_granted,
        reason=payload.reason,
    )
    return {"trial": trial}


@router.post("/trials/{trial_id}/revoke")
def revoke_trial(
    trial_id: int,
    payload: GrantRevokeRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    return {"trial": entitlement_service.admin_revoke_trial(db, admin, trial_id, payload.reason)}


@router.get("/ledger")
def list_usage_ledger(
    user_id: Optional[int] = Query(default=None, ge=1),
    product_code: Optional[str] = Query(default=None),
    event_type: Optional[str] = Query(default=None),
    limit: int = Query(default=100, ge=1, le=300),
    db: Session = Depends(get_db),
) -> dict:
    stmt = select(UsageRecord).order_by(desc(UsageRecord.created_at)).limit(limit)
    if user_id:
        stmt = stmt.where(UsageRecord.user_id == user_id)
    if product_code:
        stmt = stmt.where(UsageRecord.product_code == product_code)
    if event_type:
        stmt = stmt.where(UsageRecord.event_type == event_type)
    rows = db.execute(stmt).scalars().all()
    user_ids = {r.user_id for r in rows}
    users = (
        {
            u.id: u.email
            for u in db.execute(select(User).where(User.id.in_(user_ids))).scalars().all()
        }
        if user_ids
        else {}
    )
    return {
        "items": [
            {
                **entitlement_service._ledger_dict(r),
                "user_email": users.get(r.user_id),
            }
            for r in rows
        ]
    }
