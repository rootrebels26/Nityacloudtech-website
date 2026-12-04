"""Admin analytics — every number derives from the database, never invented.

Actuals and forecasts are returned under separate keys so a forecast can never
be mistaken for revenue already collected.
"""
from __future__ import annotations

from datetime import timedelta
from decimal import Decimal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.db import get_db, utcnow
from app.core.deps import require_staff
from app.models.billing import Subscription, SubscriptionPlan
from app.models.catalog import Course
from app.models.commerce import (
    ORDER_PAID,
    ORDER_PENDING,
    Enrollment,
    GuestCustomer,
    Order,
    OrderItem,
    Payment,
    Refund,
)
from app.models.identity import User
from app.services.periods import period_bounds_utc, period_key

router = APIRouter(prefix="/admin/analytics", tags=["Admin · Analytics"])


def _f(value) -> float:
    return float(value or 0)


@router.get("/revenue")
def revenue_series(
    days: int = Query(default=30, ge=1, le=365),
    admin: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> dict:
    since = utcnow() - timedelta(days=days)
    rows = db.execute(
        select(
            func.date(Order.paid_at).label("day"),
            func.coalesce(func.sum(Order.total_inr), 0).label("revenue"),
            func.count(Order.id).label("orders"),
        )
        .where(Order.status == ORDER_PAID, Order.paid_at >= since)
        .group_by(func.date(Order.paid_at))
        .order_by(func.date(Order.paid_at))
    ).all()

    series = [
        {"date": str(row.day), "revenue": _f(row.revenue), "orders": int(row.orders)}
        for row in rows
    ]
    gross = sum(item["revenue"] for item in series)
    orders_count = sum(item["orders"] for item in series)
    refunded = _f(db.execute(select(func.coalesce(func.sum(Refund.amount_inr), 0))).scalar())
    pending = _f(
        db.execute(
            select(func.coalesce(func.sum(Order.total_inr), 0)).where(
                Order.status == ORDER_PENDING
            )
        ).scalar()
    )

    return {
        "range_days": days,
        "series": series,
        "totals": {
            "gross_revenue": round(gross, 2),
            "refunds": round(refunded, 2),
            "net_revenue": round(gross - refunded, 2),
            "pending_value": round(pending, 2),
            "paid_orders": orders_count,
            "average_order_value": round(gross / orders_count, 2) if orders_count else 0.0,
        },
        "month_to_date": round(
            _f(
                db.execute(
                    select(func.coalesce(func.sum(Order.total_inr), 0)).where(
                        Order.status == ORDER_PAID,
                        Order.paid_at >= period_bounds_utc(period_key())[0],
                    )
                ).scalar()
            ),
            2,
        ),
    }


@router.get("/sales")
def sales_breakdown(
    admin: User = Depends(require_staff), db: Session = Depends(get_db)
) -> dict:
    course_rows = db.execute(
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
        .order_by(func.coalesce(func.sum(OrderItem.line_total_inr), 0).desc())
    ).all()

    plan_rows = db.execute(
        select(
            SubscriptionPlan.slug,
            SubscriptionPlan.name,
            func.count(OrderItem.id).label("units"),
            func.coalesce(func.sum(OrderItem.line_total_inr), 0).label("revenue"),
        )
        .join(OrderItem, OrderItem.plan_id == SubscriptionPlan.id)
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.status == ORDER_PAID)
        .group_by(SubscriptionPlan.id)
        .order_by(func.coalesce(func.sum(OrderItem.line_total_inr), 0).desc())
    ).all()

    return {
        "courses": [
            {"slug": r.slug, "title": r.title, "units": int(r.units), "revenue": _f(r.revenue)}
            for r in course_rows
        ],
        "plans": [
            {"slug": r.slug, "name": r.name, "units": int(r.units), "revenue": _f(r.revenue)}
            for r in plan_rows
        ],
    }


@router.get("/users")
def user_metrics(
    admin: User = Depends(require_staff), db: Session = Depends(get_db)
) -> dict:
    now = utcnow()
    total_users = int(db.execute(select(func.count(User.id))).scalar() or 0)
    guests = int(db.execute(select(func.count(GuestCustomer.id))).scalar() or 0)
    active_subs = int(
        db.execute(
            select(func.count(Subscription.id)).where(
                Subscription.status.in_(("active", "trial")),
                Subscription.current_period_end > now,
            )
        ).scalar()
        or 0
    )
    expired_subs = int(
        db.execute(
            select(func.count(Subscription.id)).where(Subscription.current_period_end <= now)
        ).scalar()
        or 0
    )
    paying = int(
        db.execute(
            select(func.count(func.distinct(Enrollment.user_id))).where(
                Enrollment.user_id.is_not(None)
            )
        ).scalar()
        or 0
    )
    failed_payments = int(
        db.execute(select(func.count(Payment.id)).where(Payment.status == "failed")).scalar()
        or 0
    )

    return {
        "registered_users": total_users,
        "guest_customers": guests,
        "paying_customers": paying,
        "active_subscriptions": active_subs,
        "expired_subscriptions": expired_subs,
        "failed_payments": failed_payments,
    }


@router.get("/forecast")
def forecast(
    admin: User = Depends(require_staff), db: Session = Depends(get_db)
) -> dict:
    """Expected pipeline revenue — LABELLED AS FORECAST, never mixed with actuals."""
    today = utcnow().date()
    upcoming = db.execute(
        select(Course)
        .where(
            Course.status == "published",
            Course.start_date.is_not(None),
            Course.start_date >= today,
        )
        .order_by(Course.start_date)
        .limit(20)
    ).scalars().all()

    items = []
    expected_total = Decimal("0")
    for course in upcoming:
        seats = course.seats_available if course.seats_available is not None else 0
        expected = course.charge_price * seats
        expected_total += expected
        items.append(
            {
                "slug": course.slug,
                "title": course.title,
                "start_date": course.start_date.isoformat() if course.start_date else None,
                "seats_available": seats,
                "unit_price": float(course.charge_price),
                "expected_revenue_if_sold_out": float(expected),
            }
        )

    return {
        "disclaimer": (
            "Forecast only: remaining seats x current price for published courses with "
            "a future start date. This is not booked revenue."
        ),
        "upcoming_courses": items,
        "forecast_revenue_if_sold_out": float(expected_total),
    }