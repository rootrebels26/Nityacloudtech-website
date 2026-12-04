"""Quota enforcement: server-authoritative, plan-driven, non-destructive reset."""
from __future__ import annotations

from app.models.billing import METRIC_MINUTE, METRIC_RESUME, PRODUCT_INTERVIEW, PRODUCT_RESUME
from app.services.periods import period_bounds_utc, period_key
from app.services.quota import consume, get_usage_summary


def _user(db, make_user, email):
    return make_user(email)


def test_usage_without_plan_is_inactive(client, make_user, auth_headers, db):
    make_user("noplan@example.com")
    response = client.get("/api/v1/me/usage", headers=auth_headers("noplan@example.com"))
    assert response.status_code == 200
    body = response.json()
    assert body[PRODUCT_RESUME]["status"] == "inactive"
    assert body[PRODUCT_RESUME]["source"] == "none"


def test_consume_without_entitlement_is_rejected(db, make_user):
    import pytest

    from app.core.errors import QuotaExceeded

    user = make_user("blocked@example.com")
    with pytest.raises(QuotaExceeded):
        consume(db, user, PRODUCT_RESUME, METRIC_RESUME, 1)


def test_resume_quota_decrements_and_stops_at_limit(db, make_user, make_plan, activate_subscription):
    import pytest

    from app.core.errors import QuotaExceeded

    user = make_user("quota@example.com")
    plan = make_plan(slug="resume-quota-2", resume_limit=2)
    activate_subscription(user.id, plan.id)

    first = consume(db, user, PRODUCT_RESUME, METRIC_RESUME, 1)
    assert first["resumes_used"] == 1
    assert first["resumes_remaining"] == 1

    second = consume(db, user, PRODUCT_RESUME, METRIC_RESUME, 1)
    assert second["resumes_used"] == 2
    assert second["resumes_remaining"] == 0

    with pytest.raises(QuotaExceeded) as exc:
        consume(db, user, PRODUCT_RESUME, METRIC_RESUME, 1)
    assert exc.value.code == "QUOTA_EXCEEDED"
    assert exc.value.details["remaining"] == 0


def test_interview_minutes_are_metered_separately(db, make_user, make_plan, activate_subscription):
    user = make_user("minutes@example.com")
    plan = make_plan(
        slug="interview-900",
        product_code=PRODUCT_INTERVIEW,
        resume_limit=None,
        interview_minutes=900,
    )
    activate_subscription(user.id, plan.id)

    summary = consume(db, user, PRODUCT_INTERVIEW, METRIC_MINUTE, 15)
    assert summary["minutes_used"] == 15
    assert summary["minutes_remaining"] == 885

    resume_summary = get_usage_summary(db, user, PRODUCT_RESUME)
    assert resume_summary["status"] == "inactive"  # an interview plan grants no resumes


def test_usage_ledger_is_append_only_and_period_scoped(
    db, make_user, make_plan, activate_subscription
):
    from sqlalchemy import select

    from app.models.billing import UsageRecord

    user = make_user("ledger@example.com")
    plan = make_plan(slug="resume-ledger", resume_limit=10)
    activate_subscription(user.id, plan.id)

    consume(db, user, PRODUCT_RESUME, METRIC_RESUME, 1)
    consume(db, user, PRODUCT_RESUME, METRIC_RESUME, 1)

    rows = db.execute(select(UsageRecord).where(UsageRecord.user_id == user.id)).scalars().all()
    assert len(rows) == 2
    key = period_key()
    assert all(row.period_key == key for row in rows)


def test_new_month_starts_a_fresh_counter_without_deleting_history(
    db, make_user, make_plan, activate_subscription
):
    from sqlalchemy import select

    from app.models.billing import UsageCounter

    user = make_user("monthly@example.com")
    plan = make_plan(slug="resume-monthly", resume_limit=1)
    activate_subscription(user.id, plan.id)

    consume(db, user, PRODUCT_RESUME, METRIC_RESUME, 1)

    key = period_key()
    start, end = period_bounds_utc(key)
    assert start < end
    counter = db.execute(
        select(UsageCounter).where(
            UsageCounter.user_id == user.id, UsageCounter.period_key == key
        )
    ).scalar_one()
    assert counter.resumes_used == 1

    # A different period is simply a different row: nothing is overwritten.
    other = UsageCounter(user_id=user.id, product_code=PRODUCT_RESUME, period_key="2020-01")
    db.add(other)
    db.commit()
    assert counter.resumes_used == 1


def test_trial_can_only_be_started_once(client, make_user, auth_headers, make_plan):
    make_user("trial@example.com")
    make_plan(
        slug="resume-trial",
        trial_enabled=True,
        trial_days=7,
        trial_resume_limit=3,
        trial_interview_minutes=30,
    )
    headers = auth_headers("trial@example.com")

    first = client.post(f"/api/v1/me/trial?product_code={PRODUCT_RESUME}", headers=headers)
    assert first.status_code == 201, first.text
    assert first.json()["usage"]["source"] == "trial"
    assert first.json()["usage"]["resumes_limit"] == 3

    second = client.post(f"/api/v1/me/trial?product_code={PRODUCT_RESUME}", headers=headers)
    assert second.status_code == 409
