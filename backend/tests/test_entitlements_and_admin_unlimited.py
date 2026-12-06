"""Entitlements, Admin Unlimited access, Free modes, Trials, Grants, and Concurrency tests."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest

from app.core.config import settings
from app.core.db import SessionLocal, utcnow
from app.core.errors import QuotaExceeded
from app.services.ai import set_provider
from app.models.billing import (
    LEDGER_ADMIN_UNLIMITED,
    LEDGER_REVOCATION,
    METRIC_MINUTE,
    METRIC_RESUME,
    METRIC_RESUME_DOWNLOAD,
    PRODUCT_INTERVIEW,
    PRODUCT_RESUME,
    UsageRecord,
)
from app.models.commerce import Enrollment, Order, OrderItem
from app.models.entitlement import ProductPolicy
from app.models.identity import ROLE_ADMIN, ROLE_INSTRUCTOR, User
from app.models.lms import StudentNotification
from app.services import quota


def test_admin_has_unlimited_ai_without_deductions(
    client, db, make_user, auth_headers, monkeypatch
):
    monkeypatch.setattr(settings, "DEEPSEEK_API_KEY", "")
    monkeypatch.setattr(settings, "AI_LOCAL_FALLBACK", True)
    set_provider(None)
    admin = make_user("super.owner@example.com", role=ROLE_ADMIN)
    admin.full_name = "Owner Admin"
    db.commit()
    hdr = auth_headers("super.owner@example.com")

    # Admin creates & generates resume without buying any plan
    created = client.post(
        "/api/v1/resumes",
        json={"title": "Admin Resume", "target_role": "Principal Architect", "data": {"skills": ["AWS"]}},
        headers=hdr,
    )
    assert created.status_code == 201, created.text
    rid = created.json()["id"]

    gen = client.post(f"/api/v1/resumes/{rid}/generate", headers=hdr)
    assert gen.status_code == 200, gen.text
    assert gen.json()["usage"]["is_admin_unlimited"] is True
    assert gen.json()["usage"]["resumes_used"] == 0

    # Admin export authorization succeeds with zero deduction
    exp = client.post(
        "/api/v1/resumes/studio/export-authorize",
        json={"format": "pdf", "resume_id": rid},
        headers=hdr,
    )
    assert exp.status_code == 200, exp.text
    assert exp.json()["usage"]["downloads_used"] == 0

    # Admin can start interview & answer without buying minutes
    iv = client.post(
        "/api/v1/interviews",
        json={"job_role": "Staff Cloud Engineer", "duration_minutes": 30},
        headers=hdr,
    )
    assert iv.status_code == 201, iv.text
    assert iv.json()["usage"]["is_admin_unlimited"] is True

    # Audit ledger recorded admin_unlimited with 0 balance deduction
    records = db.query(UsageRecord).filter(UsageRecord.user_id == admin.id).all()
    assert any(r.event_type == LEDGER_ADMIN_UNLIMITED and r.quantity == 0 for r in records)


def test_instructor_does_not_receive_admin_unlimited(client, make_user, auth_headers):
    make_user("inst.quota@example.com", role=ROLE_INSTRUCTOR)
    hdr = auth_headers("inst.quota@example.com")

    usage = client.get("/api/v1/me/usage", headers=hdr)
    assert usage.status_code == 200
    assert usage.json()[PRODUCT_RESUME]["is_admin_unlimited"] is False

    exp = client.post(
        "/api/v1/resumes/studio/export-authorize",
        json={"format": "pdf"},
        headers=hdr,
    )
    assert exp.status_code == 402
    assert exp.json()["error"]["code"] == "QUOTA_EXCEEDED"


def test_free_mode_toggles_preserve_pricing_and_auto_expire(
    client, db, make_user, auth_headers, make_plan, make_course
):
    make_user("owner.policy@example.com", role=ROLE_ADMIN)
    student = make_user("stu.free@example.com")
    enrolled_stu = make_user("stu.enrolled@example.com")
    admin_hdr = auth_headers("owner.policy@example.com")
    stu_hdr = auth_headers("stu.free@example.com")
    enr_hdr = auth_headers("stu.enrolled@example.com")

    plan = make_plan(slug="pro-resume-999", price="999.00", resume_limit=3)
    course = make_course(slug="cloud-free-elig")

    # Enroll second student
    ord_row = Order(
        order_ref="ORD-FREE-ELIG",
        user_id=enrolled_stu.id,
        status="paid",
        subtotal_inr=100,
        discount_inr=0,
        total_inr=100,
        currency="INR",
        source="admin_grant",
    )
    db.add(ord_row)
    db.flush()
    oi = OrderItem(
        order_id=ord_row.id,
        item_type="course",
        course_id=course.id,
        title_snapshot=course.title,
        unit_price_inr=100,
        quantity=1,
        line_total_inr=100,
    )
    db.add(oi)
    db.flush()
    db.add(
        Enrollment(
            order_id=ord_row.id,
            order_item_id=oi.id,
            user_id=enrolled_stu.id,
            course_id=course.id,
            status="active",
        )
    )
    db.commit()

    # 1. Switch to free_for_all -> unenrolled student can export/use freely
    up = client.patch(
        f"/api/v1/admin/ai-products/policies/{PRODUCT_RESUME}",
        json={"access_mode": "free_for_all", "note": "Weekend open workshop"},
        headers=admin_hdr,
    )
    assert up.status_code == 200, up.text
    assert up.json()["policy"]["access_mode"] == "free_for_all"

    exp1 = client.post(
        "/api/v1/resumes/studio/export-authorize", json={"format": "pdf"}, headers=stu_hdr
    )
    assert exp1.status_code == 200
    assert exp1.json()["usage"]["is_free_mode"] is True

    # 2. Switch back to paid -> pricing preserved untouched & unenrolled student blocked
    restored = client.patch(
        f"/api/v1/admin/ai-products/policies/{PRODUCT_RESUME}",
        json={"access_mode": "paid"},
        headers=admin_hdr,
    )
    assert restored.status_code == 200
    assert float(plan.price_inr) == 999.0

    exp2 = client.post(
        "/api/v1/resumes/studio/export-authorize", json={"format": "pdf"}, headers=stu_hdr
    )
    assert exp2.status_code == 402

    # 3. Free for eligible -> enrolled passes, unenrolled blocked
    client.patch(
        f"/api/v1/admin/ai-products/policies/{PRODUCT_RESUME}",
        json={"access_mode": "free_for_eligible"},
        headers=admin_hdr,
    )
    assert (
        client.post(
            "/api/v1/resumes/studio/export-authorize", json={"format": "docx"}, headers=enr_hdr
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/v1/resumes/studio/export-authorize", json={"format": "docx"}, headers=stu_hdr
        ).status_code
        == 402
    )

    # 4. Expired temporarily_free reverts automatically back to paid
    pol = db.query(ProductPolicy).filter(ProductPolicy.product_code == PRODUCT_RESUME).one()
    pol.access_mode = "temporarily_free"
    pol.previous_access_mode = "paid"
    pol.free_starts_at = utcnow() - timedelta(days=3)
    pol.free_ends_at = utcnow() - timedelta(minutes=5)
    db.commit()

    exp4 = client.post(
        "/api/v1/resumes/studio/export-authorize", json={"format": "pdf"}, headers=enr_hdr
    )
    assert exp4.status_code == 402
    db.refresh(pol)
    assert pol.access_mode == "paid"

    # Clean policy row so downstream unrelated tests keep default policy behavior.
    db.delete(pol)
    db.commit()


def test_trial_pause_grants_notifications_and_revocation(
    client, db, make_user, auth_headers, make_plan
):
    make_user("admin.grant@example.com", role=ROLE_ADMIN)
    student = make_user("stu.grant@example.com")
    admin_hdr = auth_headers("admin.grant@example.com")
    stu_hdr = auth_headers("stu.grant@example.com")

    make_plan(
        slug="iv-trial-plan",
        product_code=PRODUCT_INTERVIEW,
        interview_minutes=60,
        trial_enabled=True,
        trial_days=7,
        trial_interview_minutes=15,
    )

    # Admin pauses Interview Coach trials -> activation blocked
    client.patch(
        f"/api/v1/admin/ai-products/policies/{PRODUCT_INTERVIEW}",
        json={"trial_paused": True},
        headers=admin_hdr,
    )
    paused_res = client.post(f"/api/v1/me/trial?product_code={PRODUCT_INTERVIEW}", headers=stu_hdr)
    assert paused_res.status_code == 409

    # Unpause -> cannot run after revocation? Let's test Admin extra grant + notification + revocation
    grant_res = client.post(
        "/api/v1/admin/ai-products/grants",
        json={
            "user_id": student.id,
            "product_code": PRODUCT_INTERVIEW,
            "metric": METRIC_MINUTE,
            "quantity": 15,
            "reason": "Mock placement compensation",
        },
        headers=admin_hdr,
    )
    assert grant_res.status_code == 201, grant_res.text
    gid = grant_res.json()["grant"]["id"]

    # Student sees grant in /me/entitlements & receives notification
    ent = client.get("/api/v1/me/entitlements", headers=stu_hdr)
    assert ent.status_code == 200
    assert ent.json()["products"][PRODUCT_INTERVIEW]["minutes_remaining"] == 15

    notif = (
        db.query(StudentNotification)
        .filter(StudentNotification.user_id == student.id, StudentNotification.kind == "grant")
        .first()
    )
    assert notif is not None

    # Consume 5 minutes from grant
    quota.consume(db, student, PRODUCT_INTERVIEW, METRIC_MINUTE, 5)
    assert quota.get_usage_summary(db, student, PRODUCT_INTERVIEW)["minutes_remaining"] == 10

    # Admin revokes remaining 10 minutes
    rev = client.post(
        f"/api/v1/admin/ai-products/grants/{gid}/revoke",
        json={"reason": "Issued to wrong cohort"},
        headers=admin_hdr,
    )
    assert rev.status_code == 200
    assert rev.json()["grant"]["remaining"] == 0
    assert quota.get_usage_summary(db, student, PRODUCT_INTERVIEW)["minutes_remaining"] == 0

    rev_ledger = (
        db.query(UsageRecord)
        .filter(UsageRecord.user_id == student.id, UsageRecord.event_type == LEDGER_REVOCATION)
        .first()
    )
    assert rev_ledger is not None
    assert rev_ledger.quantity == -10

    # Restore clean policy table for downstream session tests
    iv_pol = db.query(ProductPolicy).filter(ProductPolicy.product_code == PRODUCT_INTERVIEW).first()
    if iv_pol:
        db.delete(iv_pol)
        db.commit()


def test_idempotency_and_concurrent_reservation_safety(db, make_user):
    admin = make_user("admin.conc@example.com", role=ROLE_ADMIN)
    stu = make_user("stu.conc@example.com")

    # Give student exactly 1 resume download grant
    from app.services import entitlement_service

    entitlement_service.issue_grant(
        db,
        admin,
        user_id=stu.id,
        product_code=PRODUCT_RESUME,
        metric=METRIC_RESUME_DOWNLOAD,
        quantity=1,
        reason="Single export test",
    )

    # Idempotent consume with same key does not double-deduct
    s1 = quota.consume(
        db, stu, PRODUCT_RESUME, METRIC_RESUME_DOWNLOAD, 1, idempotency_key="same-op-1"
    )
    s2 = quota.consume(
        db, stu, PRODUCT_RESUME, METRIC_RESUME_DOWNLOAD, 1, idempotency_key="same-op-1"
    )
    assert s1["downloads_remaining"] == 0
    assert s2["downloads_remaining"] == 0

    # Now give exactly 1 resume generation credit and race 5 threads to reserve it
    entitlement_service.issue_grant(
        db,
        admin,
        user_id=stu.id,
        product_code=PRODUCT_RESUME,
        metric=METRIC_RESUME,
        quantity=1,
        reason="Concurrency race guard test",
    )

    def _try_reserve(idx: int) -> bool:
        local_db = SessionLocal()
        try:
            u = local_db.get(User, stu.id)
            quota.reserve_usage(
                local_db,
                u,
                PRODUCT_RESUME,
                METRIC_RESUME,
                quantity=1,
                idempotency_key=f"concurrent-res-{idx}",
            )
            return True
        except QuotaExceeded:
            return False
        finally:
            local_db.close()

    with ThreadPoolExecutor(max_workers=5) as pool:
        outcomes = list(pool.map(_try_reserve, range(5)))

    assert outcomes.count(True) == 1
    assert outcomes.count(False) == 4
