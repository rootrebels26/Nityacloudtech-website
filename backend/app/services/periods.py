"""Business-timezone helpers.

India never observes DST, so a fixed +05:30 offset is exact and avoids any
dependency on the IANA tz database being installed on Windows servers.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Tuple

from app.core.db import utcnow

IST = timezone(timedelta(hours=5, minutes=30))


def business_now() -> datetime:
    """Current time in the business timezone (Asia/Kolkata)."""
    return datetime.now(timezone.utc).astimezone(IST)


def to_business(moment_utc: datetime) -> datetime:
    """Naive-UTC -> aware IST."""
    if moment_utc.tzinfo is None:
        moment_utc = moment_utc.replace(tzinfo=timezone.utc)
    return moment_utc.astimezone(IST)


def period_key(moment: datetime | None = None) -> str:
    """Monthly accounting bucket, e.g. '2026-11', evaluated in IST.

    This is what makes monthly quota resets non-destructive: a new month is
    simply a new key, so the previous period's ledger stays intact.
    """
    moment = moment or business_now()
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=IST)
    local = moment.astimezone(IST)
    return f"{local.year:04d}-{local.month:02d}"


def period_bounds_utc(key: str) -> Tuple[datetime, datetime]:
    """(start, end) of a period key, expressed as naive UTC datetimes."""
    year, month = (int(part) for part in key.split("-"))
    start_local = datetime(year, month, 1, tzinfo=IST)
    if month == 12:
        end_local = datetime(year + 1, 1, 1, tzinfo=IST)
    else:
        end_local = datetime(year, month + 1, 1, tzinfo=IST)
    return (
        start_local.astimezone(timezone.utc).replace(tzinfo=None),
        end_local.astimezone(timezone.utc).replace(tzinfo=None),
    )


def next_period_reset_utc() -> datetime:
    """When the current monthly bucket rolls over (naive UTC)."""
    _, end = period_bounds_utc(period_key())
    return end


def add_days(moment: datetime, days: int) -> datetime:
    return moment + timedelta(days=days)


def utc_naive_now() -> datetime:
    return utcnow()
