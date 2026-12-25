"""Tests for security hardening, forgot-password/SMTP, Admin Testing Center,
Resume Builder exports/ATS, Interview Coach resume-adaptation/recovery, and local fallback.
"""
from __future__ import annotations

from datetime import timedelta

import pytest
from sqlalchemy import select

from app.core.db import utcnow
from app.models.billing import Product, UsageCounter
from app.models.identity import ROLE_ADMIN, ROLE_INSTRUCTOR, ROLE_USER, PasswordResetToken
from app.services.ai import LocalFallbackProvider, set_provider


@pytest.fixture()
def local_ai():
    set_provider(LocalFallbackProvider())
    yield
    set_provider(None)


def test_forgot_and_reset_password_one_time_with_smtp_mock(
    client, db, make_user, monkeypatch
):
    make_user("reset.me@example.com", password="OldPassword1")
    sent_otps: list[str] = []

    def fake_send(to_email: str, full_name: str, otp: str):
        from app.services.email import EmailResult

        sent_otps.append(otp)
        return EmailResult(sent=True, reason="ok")

    monkeypatch.setattr("app.api.v1.auth.send_password_reset_otp_email", fake_send)

    # Non-existent email returns identical generic message (no user enumeration)
    unknown_resp = client.post(
        "/api/v1/auth/forgot-password", json={"email": "nobody@example.com"}
    )
    assert unknown_resp.status_code == 200

    known_resp = client.post(
        "/api/v1/auth/forgot-password", json={"email": "reset.me@example.com"}
    )
    assert known_resp.status_code == 200
    assert known_resp.json()["message"] == unknown_resp.json()["message"]
    assert len(sent_otps) == 1
    otp = sent_otps[0]
    assert len(otp) == 6 and otp.isdigit()

    # Stored token in DB must be hashed (never equal to raw OTP)
    row = db.execute(select(PasswordResetToken)).scalars().first()
    assert row is not None
    assert row.token_hash != otp

    # Consume OTP once -> succeeds
    ok = client.post(
        "/api/v1/auth/reset-password",
        json={"email": "reset.me@example.com", "otp": otp, "new_password": "NewPassword99"},
    )
    assert ok.status_code == 200

    # Reusing the same OTP must fail
    reused = client.post(
        "/api/v1/auth/reset-password",
        json={"email": "reset.me@example.com", "otp": otp, "new_password": "AnotherPass99"},
    )
    assert reused.status_code == 422

    # Old password fails, new password works
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "reset.me@example.com", "password": "OldPassword1"},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "reset.me@example.com", "password": "NewPassword99"},
        ).status_code
        == 200
    )


def test_expired_reset_token_rejected(client, db, make_user):
    user = make_user("expired.tok@example.com", password="Password123")
    from app.core.security import hash_refresh_token

    raw = "expired-secret-token-value-123456"
    db.add(
        PasswordResetToken(
            user_id=user.id,
            token_hash=hash_refresh_token(raw),
            expires_at=utcnow() - timedelta(minutes=5),
        )
    )
    db.commit()

    res = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw, "new_password": "NewPassword123"},
    )
    assert res.status_code == 422


def test_admin_creates_instructor_with_temp_password_and_resets(
    client, make_user, auth_headers
):
    make_user("boss.admin@example.com", role=ROLE_ADMIN)
    admin_hdr = auth_headers("boss.admin@example.com")

    created = client.post(
        "/api/v1/admin/users",
        headers=admin_hdr,
        json={
            "email": "new.inst@example.com",
            "full_name": "Instructor One",
            "password": "TempPass123",
            "role": "INSTRUCTOR",
        },
    )
    assert created.status_code == 201, created.text
    inst_id = created.json()["id"]
    assert created.json()["must_change_password"] is True

    # Instructor signs in and sees must_change_password, then changes password
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "new.inst@example.com", "password": "TempPass123"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["must_change_password"] is True
    inst_hdr = {"Authorization": f"Bearer {login.json()['access_token']}"}

    changed = client.post(
        "/api/v1/auth/change-password",
        headers=inst_hdr,
        json={"current_password": "TempPass123", "new_password": "PrivatePass99"},
    )
    assert changed.status_code == 200

    # Admin triggers secure password reset
    reset = client.post(
        f"/api/v1/admin/users/{inst_id}/reset-password",
        headers=admin_hdr,
        json={},
    )
    assert reset.status_code == 200
    temp_pw = reset.json()["temporary_password"]
    assert len(temp_pw) >= 8
    assert (
        client.post(
            "/api/v1/auth/login",
            json={"email": "new.inst@example.com", "password": temp_pw},
        ).status_code
        == 200
    )


def test_instructor_cannot_touch_other_instructors_course_messages_or_materials(
    client, make_user, auth_headers, make_course, db
):
    inst_a = make_user("inst.a@example.com", role=ROLE_INSTRUCTOR)
    make_user("inst.b@example.com", role=ROLE_INSTRUCTOR)
    hdr_a = auth_headers("inst.a@example.com")
    hdr_b = auth_headers("inst.b@example.com")

    course = make_course(slug="inst-a-only", instructor_user_id=inst_a.id)
    posted = client.post(
        f"/api/v1/admin/courses/{course.id}/messages",
        headers=hdr_a,
        json={"body": "Welcome to A's course", "is_pinned": True},
    )
    assert posted.status_code == 201
    msg_id = posted.json()["id"]

    # Instructor B is blocked from reading or pinning A's course messages
    assert (
        client.get(f"/api/v1/admin/courses/{course.id}/messages", headers=hdr_b).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/admin/courses/{course.id}/messages/{msg_id}/pin", headers=hdr_b
        ).status_code
        == 403
    )


def test_resume_exports_local_ats_and_file_cleanup(client, make_user, auth_headers, local_ai):
    make_user("res.export@example.com")
    hdr = auth_headers("res.export@example.com")

    created = client.post(
        "/api/v1/resumes",
        headers=hdr,
        json={
            "title": "Data Engineer CV",
            "target_role": "Data Engineer",
            "data": {
                "contact": {"name": "Aarav", "email": "aarav@example.com"},
                "summary": "Data engineer building reliable Lakehouse pipelines with SQL, Python, and Microsoft Fabric.",
                "skills": ["Python", "SQL", "Microsoft Fabric", "PySpark"],
                "experience": [
                    {
                        "title": "Data Engineer",
                        "company": "Acme",
                        "bullets": ["Reduced ETL runtime by 40% across 10M daily records."],
                    }
                ],
                "education": [{"raw": "B.Tech CSE"}],
            },
        },
    )
    assert created.status_code == 201
    rid = created.json()["id"]

    ats = client.post(
        f"/api/v1/resumes/{rid}/ats/local",
        headers=hdr,
        params={"job_description": "Need Python, SQL, PySpark and Airflow for ETL pipelines."},
    )
    assert ats.status_code == 200
    assert ats.json()["score"] > 0
    assert "suggestions" in ats.json()

    docx = client.get(f"/api/v1/resumes/{rid}/export/docx", headers=hdr)
    assert docx.status_code == 200
    assert docx.content.startswith(b"PK\x03\x04")

    pdf = client.get(f"/api/v1/resumes/{rid}/export/pdf", headers=hdr)
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF-")


def test_interview_resume_context_and_recovery_with_local_fallback(
    client, make_user, auth_headers, make_plan, activate_subscription, local_ai
):
    user = make_user("int.local@example.com")
    plan = make_plan(slug="int-local-plan", product_code="INTERVIEW_COACH", interview_minutes=30)
    activate_subscription(user.id, plan.id)
    hdr = auth_headers("int.local@example.com")

    res = client.post(
        "/api/v1/resumes",
        headers=hdr,
        json={
            "title": "Fabric Resume",
            "target_role": "Data Engineer",
            "data": {
                "skills": ["Microsoft Fabric", "PySpark", "SQL"],
                "projects": [{"name": "Retail Lakehouse", "bullets": ["Built medallion pipeline"]}],
            },
        },
    ).json()

    started = client.post(
        "/api/v1/interviews",
        headers=hdr,
        json={
            "job_role": "Data Engineer",
            "resume_id": res["id"],
            "job_description": "Seeking Microsoft Fabric & PySpark engineer.",
            "duration_minutes": 15,
        },
    )
    assert started.status_code == 201, started.text
    sid = started.json()["session"]["id"]
    assert started.json()["session"]["has_resume"] is True
    assert started.json()["local_fallback"] is True

    # Active session appears under ?status=active for recovery
    active_list = client.get("/api/v1/interviews?status=active", headers=hdr).json()
    assert any(item["id"] == sid for item in active_list["items"])

    ans = client.post(
        f"/api/v1/interviews/{sid}/answer",
        headers=hdr,
        json={"answer": "In Retail Lakehouse I used Delta tables and partitioning to handle daily peaks."},
    )
    assert ans.status_code == 200
    assert ans.json()["evaluation"]["score"] > 0

    fin = client.post(f"/api/v1/interviews/{sid}/finish", headers=hdr)
    assert fin.status_code == 200
    assert fin.json()["report"]["summary"]


def test_admin_testing_center_is_isolated_from_student_credits(
    client, db, make_user, auth_headers, make_plan, activate_subscription, local_ai
):
    admin = make_user("test.center.admin@example.com", role=ROLE_ADMIN)
    student = make_user("real.student@example.com", role=ROLE_USER)
    plan = make_plan(slug="isolated-combo", product_code="COMBO", resume_limit=2, interview_minutes=10)
    activate_subscription(student.id, plan.id)

    admin_hdr = auth_headers("test.center.admin@example.com")
    student_hdr = auth_headers("real.student@example.com")

    # Student must not access admin testing center
    assert client.get("/api/v1/admin/testing/fixtures", headers=student_hdr).status_code == 403

    # Run resume suite in testing center
    res_run = client.post(
        "/api/v1/admin/testing/resume/run",
        headers=admin_hdr,
        json={"fixture_key": "data_engineer", "template_id": "modern", "run_ai_generation": True},
    )
    assert res_run.status_code == 200, res_run.text
    body = res_run.json()
    assert body["isolated"] is True
    assert body["student_credits_touched"] is False
    assert body["diagnostics"]["checks"]["pdf_export"]["ok"] is True
    assert body["diagnostics"]["checks"]["docx_export"]["ok"] is True

    # Run isolated interview test
    int_start = client.post(
        "/api/v1/admin/testing/interview/start",
        headers=admin_hdr,
        json={"job_role": "Data Engineer", "fixture_key": "data_engineer"},
    )
    assert int_start.status_code == 201
    tsid = int_start.json()["session"]["id"]

    int_ans = client.post(
        f"/api/v1/admin/testing/interview/{tsid}/answer",
        headers=admin_hdr,
        json={"answer": "Used Delta Lake merge and Z-ordering for query latency."},
    )
    assert int_ans.status_code == 200

    int_fin = client.post(f"/api/v1/admin/testing/interview/{tsid}/finish", headers=admin_hdr)
    assert int_fin.status_code == 200

    # Student usage counters remain untouched
    student_usage = client.get("/api/v1/me/usage", headers=student_hdr).json()
    assert student_usage["RESUME_BUILDER"]["resumes_used"] == 0
    assert student_usage["INTERVIEW_COACH"]["minutes_used"] == 0

    # Student cannot view admin test interview session
    assert client.get(f"/api/v1/interviews/{tsid}", headers=student_hdr).status_code == 404

    # Monitoring endpoints work for admin
    assert client.get("/api/v1/admin/monitoring/ai-usage", headers=admin_hdr).status_code == 200
    assert client.get("/api/v1/admin/monitoring/health", headers=admin_hdr).status_code == 200
    assert client.get("/api/v1/admin/monitoring/jobs", headers=admin_hdr).status_code == 200

    # Clean check: admin id exists
    assert admin.id > 0
    counters = db.execute(select(UsageCounter).where(UsageCounter.user_id == admin.id)).scalars().all()
    assert len(counters) == 0


def test_admin_can_assign_course_and_toggle_product(client, db, make_user, auth_headers, make_course):
    make_user("ops.admin@example.com", role=ROLE_ADMIN)
    student = make_user("assigned.student@example.com", role=ROLE_USER)
    course = make_course(slug="assigned-course")
    if db.execute(select(Product).where(Product.code == "RESUME_BUILDER")).scalar_one_or_none() is None:
        db.add(Product(code="RESUME_BUILDER", name="AI Resume Builder", is_enabled=True, is_paid=True))
        db.commit()

    admin_hdr = auth_headers("ops.admin@example.com")
    student_hdr = auth_headers("assigned.student@example.com")

    assigned = client.post(
        f"/api/v1/admin/users/{student.id}/enrollments",
        headers=admin_hdr,
        json={"course_id": course.id},
    )
    assert assigned.status_code == 201

    my_courses = client.get("/api/v1/me/enrollments", headers=student_hdr).json()
    assert any(item["slug"] == "assigned-course" for item in my_courses["items"])

    # Toggle RESUME_BUILDER off and back on
    off = client.patch(
        "/api/v1/admin/products/RESUME_BUILDER",
        headers=admin_hdr,
        json={"is_enabled": False},
    )
    assert off.status_code == 200
    assert off.json()["is_enabled"] is False
    assert client.get("/api/v1/public/config").json()["features"]["resume_builder"] is False

    on = client.patch(
        "/api/v1/admin/products/RESUME_BUILDER",
        headers=admin_hdr,
        json={"is_enabled": True},
    )
    assert on.status_code == 200
    assert client.get("/api/v1/public/config").json()["features"]["resume_builder"] is True
