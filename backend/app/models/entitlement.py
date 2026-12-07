"""Product access policies, manual entitlement grants, and usage reservations."""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base, utcnow

ACCESS_PAID = "paid"
ACCESS_FREE_TRIAL = "free_trial"
ACCESS_FREE_ELIGIBLE = "free_for_eligible"
ACCESS_FREE_ALL = "free_for_all"
ACCESS_TEMP_FREE = "temporarily_free"
ACCESS_DISABLED = "disabled"
ACCESS_MODES = (
    ACCESS_PAID,
    ACCESS_FREE_TRIAL,
    ACCESS_FREE_ELIGIBLE,
    ACCESS_FREE_ALL,
    ACCESS_TEMP_FREE,
    ACCESS_DISABLED,
)

GRANT_ADMIN = "admin_grant"
GRANT_BONUS = "bonus"
GRANT_TRIAL_OVERRIDE = "trial_override"
GRANT_CORRECTION = "correction"

RES_RESERVED = "reserved"
RES_FINALIZED = "finalized"
RES_RELEASED = "released"
RES_EXPIRED = "expired"


class ProductPolicy(Base):
    """Per-product commercial/trial/free-access policy controlled by Admins."""

    __tablename__ = "product_policies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    product_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    access_mode: Mapped[str] = mapped_column(String(32), default=ACCESS_FREE_TRIAL, nullable=False)
    previous_access_mode: Mapped[Optional[str]] = mapped_column(String(32))
    free_starts_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    free_ends_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    trial_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    trial_paused: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    trial_duration_days: Mapped[int] = mapped_column(Integer, default=7, nullable=False)
    trial_resume_limit: Mapped[Optional[int]] = mapped_column(Integer)
    trial_resume_downloads_limit: Mapped[Optional[int]] = mapped_column(Integer)
    trial_interview_minutes: Mapped[Optional[int]] = mapped_column(Integer)
    trial_once_per_user: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    eligible_rule: Mapped[Optional[dict]] = mapped_column(JSON)
    note: Mapped[Optional[str]] = mapped_column(String(255))
    updated_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow, nullable=False
    )


class EntitlementGrant(Base):
    """Admin-issued usage credits/minutes with reason, expiry, and revocation support."""

    __tablename__ = "entitlement_grants"
    __table_args__ = (
        Index("ix_grant_user_product_metric", "user_id", "product_code", "metric"),
        Index("ix_grant_expiry", "expires_at", "revoked_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    product_code: Mapped[str] = mapped_column(String(40), nullable=False)
    metric: Mapped[str] = mapped_column(String(32), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    remaining: Mapped[int] = mapped_column(Integer, nullable=False)
    grant_type: Mapped[str] = mapped_column(String(32), default=GRANT_ADMIN, nullable=False)
    reason: Mapped[str] = mapped_column(String(255), nullable=False)
    granted_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    starts_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    revocable: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    revoked_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    revoke_reason: Mapped[Optional[str]] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)


class UsageReservation(Base):
    """Concurrency-safe two-phase reservation before final AI/export debit."""

    __tablename__ = "usage_reservations"
    __table_args__ = (
        UniqueConstraint("idempotency_key", name="uq_usage_res_idempotency"),
        Index("ix_usage_res_user_status", "user_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    idempotency_key: Mapped[str] = mapped_column(String(80), nullable=False)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    product_code: Mapped[str] = mapped_column(String(40), nullable=False)
    metric: Mapped[str] = mapped_column(String(32), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    source: Mapped[str] = mapped_column(String(32), nullable=False)
    grant_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("entitlement_grants.id", ondelete="SET NULL")
    )
    status: Mapped[str] = mapped_column(String(16), default=RES_RESERVED, nullable=False)
    reference_type: Mapped[Optional[str]] = mapped_column(String(40))
    reference_id: Mapped[Optional[int]] = mapped_column(Integer)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    finalized_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)


class InterviewTemplate(Base):
    """Curated or role-specific interview template gated by default status or explicit grants."""

    __tablename__ = "interview_templates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    role_title: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(40), default="technical", nullable=False)
    difficulty: Mapped[str] = mapped_column(String(20), default="medium", nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(500))
    prompts_json: Mapped[Optional[list]] = mapped_column(JSON)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)


class UserTemplateGrant(Base):
    """Server-authoritative per-student entitlement to a specific interview template."""

    __tablename__ = "user_template_grants"
    __table_args__ = (
        Index("ix_user_tpl_grant_user", "user_id", "template_id"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    template_id: Mapped[int] = mapped_column(
        ForeignKey("interview_templates.id", ondelete="CASCADE"), nullable=False
    )
    granted_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    source: Mapped[str] = mapped_column(String(32), default="admin_grant", nullable=False)
    reason: Mapped[str] = mapped_column(String(255), nullable=False)
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    revoked_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
