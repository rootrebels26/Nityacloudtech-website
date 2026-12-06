"""Products, plans, subscriptions, trials and usage accounting."""
from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, utcnow

PRODUCT_RESUME = "RESUME_BUILDER"
PRODUCT_INTERVIEW = "INTERVIEW_COACH"
PRODUCT_COMBO = "COMBO"

METRIC_RESUME = "resume_generated"
METRIC_RESUME_OPTIMIZE = "resume_optimized"
METRIC_RESUME_DOWNLOAD = "resume_download"
METRIC_RESUME_ATS = "resume_ats"
METRIC_MINUTE = "interview_minute"
METRIC_SESSION = "interview_session"

LEDGER_PURCHASE = "purchase"
LEDGER_TRIAL = "trial_grant"
LEDGER_ADMIN_GRANT = "admin_grant"
LEDGER_USAGE = "usage_deduction"
LEDGER_REFUND = "refund"
LEDGER_EXPIRY = "expiry"
LEDGER_REVOCATION = "revocation"
LEDGER_FREE_POLICY = "free_policy_grant"
LEDGER_ADJUSTMENT = "adjustment"
LEDGER_CORRECTION = "correction"
LEDGER_ADMIN_UNLIMITED = "admin_unlimited"


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(255))
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_paid: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)


class SubscriptionPlan(Base):
    __tablename__ = "subscription_plans"
    __table_args__ = (Index("ix_plans_status_order", "status", "sort_order"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    price_inr: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=Decimal("0"))
    promo_price_inr: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2))
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)
    billing_period: Mapped[str] = mapped_column(String(16), default="monthly", nullable=False)
    validity_days: Mapped[int] = mapped_column(Integer, default=30, nullable=False)

    # Entitlements (NULL = unlimited)
    resume_limit: Mapped[Optional[int]] = mapped_column(Integer)
    interview_minutes: Mapped[Optional[int]] = mapped_column(Integer)
    daily_interview_minutes: Mapped[Optional[int]] = mapped_column(Integer)
    reset_policy: Mapped[str] = mapped_column(String(16), default="monthly_cycle", nullable=False)

    # Trial configuration
    trial_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    trial_days: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    trial_resume_limit: Mapped[Optional[int]] = mapped_column(Integer)
    trial_interview_minutes: Mapped[Optional[int]] = mapped_column(Integer)

    features_json: Mapped[Optional[list]] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(16), default="active", nullable=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    product_links: Mapped[list["PlanProduct"]] = relationship(
        back_populates="plan", cascade="all, delete-orphan", lazy="selectin"
    )

    @property
    def effective_price(self) -> Decimal:
        return self.promo_price_inr if self.promo_price_inr is not None else self.price_inr

    @property
    def product_codes(self) -> list[str]:
        return [link.product.code for link in self.product_links if link.product]


class PlanProduct(Base):
    __tablename__ = "plan_products"

    plan_id: Mapped[int] = mapped_column(
        ForeignKey("subscription_plans.id", ondelete="CASCADE"), primary_key=True
    )
    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="CASCADE"), primary_key=True
    )

    plan: Mapped[SubscriptionPlan] = relationship(back_populates="product_links")
    product: Mapped[Product] = relationship(lazy="joined")


class PlanFeature(Base):
    __tablename__ = "plan_features"
    __table_args__ = (UniqueConstraint("plan_id", "key", name="uq_plan_feature_key"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    plan_id: Mapped[int] = mapped_column(
        ForeignKey("subscription_plans.id", ondelete="CASCADE"), nullable=False
    )
    key: Mapped[str] = mapped_column(String(60), nullable=False)
    label: Mapped[str] = mapped_column(String(120), nullable=False)
    value: Mapped[Optional[str]] = mapped_column(String(255))
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)


class Subscription(Base):
    __tablename__ = "subscriptions"
    __table_args__ = (
        Index("ix_subs_user_status", "user_id", "status"),
        Index("ix_subs_status_end", "status", "current_period_end"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    plan_id: Mapped[int] = mapped_column(ForeignKey("subscription_plans.id"), nullable=False)
    status: Mapped[str] = mapped_column(String(16), default="active", nullable=False)
    source: Mapped[str] = mapped_column(String(16), default="razorpay", nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    current_period_start: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    current_period_end: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    trial_ends_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    cancelled_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    razorpay_payment_id: Mapped[Optional[str]] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    plan: Mapped[SubscriptionPlan] = relationship(lazy="joined")

    @property
    def is_current(self) -> bool:
        return self.status in ("active", "trial") and self.current_period_end > utcnow()


class Trial(Base):
    """One trial per (user, product) — the abuse guard from brief section 7F."""

    __tablename__ = "trials"
    __table_args__ = (UniqueConstraint("user_id", "product_code", name="uq_trial_user_product"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    product_code: Mapped[str] = mapped_column(String(40), nullable=False)
    plan_id: Mapped[int] = mapped_column(ForeignKey("subscription_plans.id"), nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    resumes_granted: Mapped[Optional[int]] = mapped_column(Integer)
    downloads_granted: Mapped[Optional[int]] = mapped_column(Integer)
    minutes_granted: Mapped[Optional[int]] = mapped_column(Integer)
    resumes_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    downloads_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    minutes_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    granted_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    revoked_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    revoke_reason: Mapped[Optional[str]] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(16), default="active", nullable=False)


class UsageRecord(Base):
    """Append-only ledger: never updated, never deleted."""

    __tablename__ = "usage_records"
    __table_args__ = (
        Index("ix_usage_user_product_period", "user_id", "product_code", "period_key"),
        Index("ix_usage_created", "created_at"),
        Index("ix_usage_metric_created", "metric", "created_at"),
        UniqueConstraint("user_id", "idempotency_key", name="uq_usage_user_idempotency"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    subscription_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("subscriptions.id", ondelete="SET NULL")
    )
    product_code: Mapped[str] = mapped_column(String(40), nullable=False)
    metric: Mapped[str] = mapped_column(String(32), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    period_key: Mapped[str] = mapped_column(String(7), nullable=False)
    event_type: Mapped[str] = mapped_column(String(32), default=LEDGER_USAGE, nullable=False)
    source: Mapped[Optional[str]] = mapped_column(String(32))
    reason: Mapped[Optional[str]] = mapped_column(String(255))
    created_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL")
    )
    idempotency_key: Mapped[Optional[str]] = mapped_column(String(80))
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime)
    reference_type: Mapped[Optional[str]] = mapped_column(String(40))
    reference_id: Mapped[Optional[int]] = mapped_column(Integer)
    meta_json: Mapped[Optional[dict]] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)


class UsageCounter(Base):
    """Fast read model; rebuildable from usage_records at any time."""

    __tablename__ = "usage_counters"
    __table_args__ = (
        UniqueConstraint("user_id", "product_code", "period_key", name="uq_counter_scope"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    product_code: Mapped[str] = mapped_column(String(40), nullable=False)
    period_key: Mapped[str] = mapped_column(String(7), nullable=False)
    resumes_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    downloads_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    optimizations_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    minutes_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow, nullable=False
    )