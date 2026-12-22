"""Comprehensive E2E audit tests for AI Resume Builder entitlements, concurrency, isolation, and export."""
from __future__ import annotations

import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import fitz
import pytest

from app.core.db import utcnow
from app.models.billing import METRIC_RESUME, METRIC_RESUME_DOWNLOAD, PRODUCT_RESUME, Subscription
from app.models.entitlement import EntitlementGrant


def _make_pdf(lines: list[str]) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    y = 60
    for line in lines:
        page.insert_text((50, y), line, fontsize=11)
        y += 18
    data = doc.tobytes()
    doc.close()
    return data


SAMPLE_LINES = [
    "Neha Kulkarni",
    "neha.kulkarni@example.com | +91 9876543210 | Pune, India",
    "SUMMARY: Senior Python & FastAPI Developer with 4 years building cloud APIs.",
    "EXPERIENCE: Software Engineer | FinGrid | 2021 - Present",
    "- Built async FastAPI services handling 2k req/s with PostgreSQL and Redis.",
    "SKILLS: Python, FastAPI, PostgreSQL, Redis, Docker",
    "EDUCATION: B.Tech Computer Science, COEP Pune, 2021",
]


def test_scenarios_a_b_c_d_e_entitlement_lifecycle(
    client, db, make_user, auth_headers, make_plan, activate_subscription
):
    uid = uuid.uuid4().hex[:6]
    user = make_user(f"ent.{uid}@example.com")
    headers = auth_headers(user.email)

    # No plan -> blocked on parse, import, studio AI, and export
    pdf = _make_pdf(SAMPLE_LINES)
    assert (
        client.post(
            "/api/v1/resumes/studio/parse",
            headers=headers,
            files={"file": ("cv.pdf", pdf, "application/pdf")},
        ).status_code
        == 402
    )
    assert (
        client.post(
            "/api/v1/resumes/import",
            headers=headers,
            files={"file": ("cv.pdf", pdf, "application/pdf")},
        ).status_code
        == 402
    )

    # Scenario A: Active plan with 2 resume/AI credits + 1 download (via trial or plan)
    plan = make_plan(slug=f"pro-{uid}", product_code=PRODUCT_RESUME, resume_limit=2)
    activate_subscription(user.id, plan.id)

    # 1st credit: /studio/parse
    r_parse = client.post(
        "/api/v1/resumes/studio/parse",
        headers=headers,
        files={"file": ("neha.pdf", pdf, "application/pdf")},
    )
    assert r_parse.status_code == 200, r_parse.text
    assert r_parse.json()["usage"]["resumes_remaining"] == 1

    # 2nd credit: /studio/generate-summary
    r_sum = client.post(
        "/api/v1/resumes/studio/generate-summary",
        headers=headers,
        json={"target_role": "Backend Engineer", "experience": [{"position": "SWE", "company": "FinGrid"}]},
    )
    assert r_sum.status_code == 200, r_sum.text
    assert r_sum.json()["usage"]["resumes_remaining"] == 0

    # Create a resume row to test export & /generate
    r_create = client.post(
        "/api/v1/resumes",
        headers=headers,
        json={"title": "Neha Resume", "data": {"contact": {"name": "Neha"}, "skills": ["Python"]}},
    )
    assert r_create.status_code == 201
    rid = r_create.json()["id"]

    # Scenario B: Exhausted plan -> ALL restricted endpoints return 402
    assert (
        client.post(
            "/api/v1/resumes/studio/parse",
            headers=headers,
            files={"file": ("neha.pdf", pdf, "application/pdf")},
        ).status_code
        == 402
    )
    assert (
        client.post(
            "/api/v1/resumes/import",
            headers=headers,
            files={"file": ("neha.pdf", pdf, "application/pdf")},
        ).status_code
        == 402
    )
    assert client.post(f"/api/v1/resumes/{rid}/generate", headers=headers).status_code == 402
    assert client.post(f"/api/v1/resumes/{rid}/optimize", headers=headers, json={"mode": "summary"}).status_code == 402
    assert client.post("/api/v1/resumes/studio/improve-bullet", headers=headers, json={"bullet": "Built API"}).status_code == 402
    assert client.post("/api/v1/resumes/studio/review", headers=headers, json={"resume_data": {}}).status_code == 402
    assert client.post("/api/v1/resumes/studio/tailor", headers=headers, json={"resume_data": {}, "job_description": "Python FastAPI engineer"}).status_code == 402
    assert client.post("/api/v1/resumes/studio/ats", headers=headers, json={"resume_data": {}}).status_code == 402
    assert client.post("/api/v1/resumes/studio/smart-condense", headers=headers, json={"resume_data": {}, "target_pages": 1}).status_code == 402
    assert client.post("/api/v1/resumes/studio/suggest-roles", headers=headers, json={"resume_data": {}}).status_code == 402

    # Saved resumes & usage summary remain accessible
    assert client.get("/api/v1/resumes", headers=headers).status_code == 200
    assert client.get("/api/v1/resumes/usage/summary", headers=headers).status_code == 200

    # Scenario E: Admin-granted credits restore access
    admin = make_user(f"adm.{uid}@example.com")
    db.add(
        EntitlementGrant(
            user_id=user.id,
            product_code=PRODUCT_RESUME,
            metric=METRIC_RESUME,
            quantity=1,
            remaining=1,
            starts_at=utcnow() - timedelta(minutes=1),
            reason="Audit test top-up",
            granted_by_user_id=admin.id,
        )
    )
    db.commit()
    r_parse2 = client.post(
        "/api/v1/resumes/studio/parse",
        headers=headers,
        files={"file": ("neha.pdf", pdf, "application/pdf")},
    )
    u_sum = client.get("/api/v1/resumes/usage/summary", headers=headers).json()
    assert r_parse2.status_code == 200, (r_parse2.text, u_sum.get("resumes_used"), u_sum.get("resumes_limit"), u_sum.get("resumes_granted_remaining"), u_sum.get("resumes_remaining"))

    # Scenario C: Expired subscription -> rejected on export & parse
    sub = db.query(Subscription).filter(Subscription.user_id == user.id).first()
    sub.current_period_end = utcnow() - timedelta(days=1)
    db.commit()
    assert client.get(f"/api/v1/resumes/{rid}/export/pdf", headers=headers).status_code == 402
    assert client.get(f"/api/v1/resumes/{rid}/export/docx", headers=headers).status_code == 402

    # Scenario D: Renewed/purchased plan -> PDF & DOCX exports succeed with valid binary payloads
    sub.current_period_end = utcnow() + timedelta(days=30)
    db.commit()
    pdf_resp = client.get(f"/api/v1/resumes/{rid}/export/pdf", headers=headers)
    assert pdf_resp.status_code == 200
    assert pdf_resp.content.startswith(b"%PDF-")
    docx_resp = client.get(f"/api/v1/resumes/{rid}/export/docx", headers=headers)
    assert docx_resp.status_code == 200
    assert docx_resp.content.startswith(b"PK\x03\x04")


def test_scenario_f_g_h_isolation_failure_refund_and_concurrency(
    client, make_user, auth_headers, make_plan, activate_subscription
):
    uid = uuid.uuid4().hex[:6]
    user_a = make_user(f"iso_a.{uid}@example.com")
    user_b = make_user(f"iso_b.{uid}@example.com")
    hdr_a = auth_headers(user_a.email)
    hdr_b = auth_headers(user_b.email)

    plan = make_plan(slug=f"conc-{uid}", product_code=PRODUCT_RESUME, resume_limit=1)
    activate_subscription(user_a.id, plan.id)
    activate_subscription(user_b.id, plan.id)

    # Scenario G: Extraction failure (corrupted PDF) does NOT consume credit
    bad_pdf = b"%PDF-1.4\nCORRUPT"
    r_bad = client.post(
        "/api/v1/resumes/import",
        headers=hdr_a,
        files={"file": ("bad.pdf", bad_pdf, "application/pdf")},
    )
    assert r_bad.status_code == 422
    assert client.get("/api/v1/resumes/usage/summary", headers=hdr_a).json()["resumes_remaining"] == 1

    # Scenario H: Two concurrent /studio/parse requests with 1 credit left -> only 1 succeeds
    good_pdf = _make_pdf(SAMPLE_LINES)

    def _call():
        return client.post(
            "/api/v1/resumes/studio/parse",
            headers=hdr_a,
            files={"file": ("neha.pdf", good_pdf, "application/pdf")},
        ).status_code

    with ThreadPoolExecutor(max_workers=2) as ex:
        statuses = list(ex.map(lambda _: _call(), range(2)))
    assert sorted(statuses) == [200, 402], f"Expected [200, 402], got {statuses}"
    assert client.get("/api/v1/resumes/usage/summary", headers=hdr_a).json()["resumes_remaining"] == 0

    # Scenario F: Cross-user isolation
    r_b = client.post(
        "/api/v1/resumes/import",
        headers=hdr_b,
        files={"file": ("neha.pdf", good_pdf, "application/pdf")},
    )
    assert r_b.status_code == 201
    bid = r_b.json()["resume"]["id"]
    assert client.get(f"/api/v1/resumes/{bid}", headers=hdr_a).status_code == 404
    assert client.get(f"/api/v1/resumes/{bid}/source", headers=hdr_a).status_code == 404
    assert client.get(f"/api/v1/resumes/{bid}/export/pdf", headers=hdr_a).status_code == 404
    assert client.delete(f"/api/v1/resumes/{bid}", headers=hdr_a).status_code == 404
