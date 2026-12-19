"""Tests for 5 mock interview modes, role-aligned project ranking, report validation, and IDOR isolation."""
from __future__ import annotations

import pytest

from app.models.billing import PRODUCT_INTERVIEW
from app.services.ai.interview_personalization import rank_projects_for_role
from app.services.ai.interview_service import build_deep_report, validate_report_consistency


def test_project_ranking_picks_strongest_role_aligned_project():
    resume = {
        "skills": ["Python", "PySpark", "Delta Lake", "SQL", "HTML", "CSS"],
        "projects": [
            {"name": "Personal Portfolio Site", "tech_stack": ["HTML", "CSS"], "bullets": ["Static landing page."]},
            {
                "name": "Lakehouse Delta Pipeline",
                "tech_stack": ["Python", "PySpark", "Delta Lake", "SQL"],
                "bullets": ["Processed 40GB daily with automated schema checks.", "Cut shuffle skew by 32%."],
            },
            {"name": "Todo CLI", "tech_stack": ["Python"], "bullets": ["Local task list."]},
        ],
    }
    ranked = rank_projects_for_role(resume, job_role="Data Engineer", job_description="PySpark Delta Lake ETL")
    assert ranked[0]["name"] == "Lakehouse Delta Pipeline"
    assert "pyspark" in ranked[0]["reason"].lower() or "delta" in ranked[0]["reason"].lower()


@pytest.mark.parametrize(
    "mode,expected_cat",
    [
        ("hr_behavioral", "behavioral"),
        ("technical", "technical"),
        ("project_deep_dive", "Project"),
        ("company_job", "company_fit"),
        ("full_length", "Project"),
    ],
)
def test_five_mock_interview_modes_end_to_end(client, make_user, make_plan, auth_headers, activate_subscription, mode, expected_cat):
    email = f"{mode}@example.com"
    user = make_user(email)
    plan = make_plan(slug=f"int-{mode}", product_code=PRODUCT_INTERVIEW, interview_minutes=120)
    activate_subscription(user.id, plan.id)
    headers = auth_headers(email)

    # Create a resume with 2 projects
    up = client.post(
        "/api/v1/resumes",
        headers=headers,
        json={
            "title": "Candidate Resume",
            "data": {
                "name": "Riya Sen",
                "skills": ["Python", "FastAPI", "PostgreSQL", "Docker"],
                "projects": [
                    {
                        "name": "Payment Webhook Dispatcher",
                        "tech_stack": ["Python", "FastAPI", "PostgreSQL"],
                        "bullets": ["Handled 10k webhooks/min with idempotency keys."],
                    }
                ],
            },
        },
    )
    assert up.status_code in (200, 201), up.text
    resume_id = up.json()["id"] if "id" in up.json() else up.json()["resume"]["id"]

    # 1. Start without welcome -> immediately opens with mode-specific category
    r = client.post(
        "/api/v1/interviews",
        headers=headers,
        json={
            "job_role": "Backend Developer",
            "company": "FinPay",
            "interview_mode": mode,
            "resume_id": resume_id,
            "include_welcome": False,
        },
    )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["question"]["category"] == expected_cat

    # 2. Start with welcome -> opens with personalized welcome greeting
    rw = client.post(
        "/api/v1/interviews",
        headers=headers,
        json={
            "job_role": "Backend Developer",
            "company": "FinPay",
            "interview_mode": mode,
            "resume_id": resume_id,
            "include_welcome": True,
        },
    )
    assert rw.status_code == 201, rw.text
    assert "welcome" in rw.json()["question"]["question"].lower()
    assert "FinPay" in rw.json()["question"]["question"]


def test_deterministic_report_validation_and_evidence_trail():
    turns = [
        {
            "seq": 1,
            "question": "Explain idempotency in Payment Webhook Dispatcher.",
            "answer": "We stored a unique idempotency_key in PostgreSQL with a unique constraint.",
            "score": 84.0,
            "category": "Project",
            "evaluation": {"overall_score": 84.0, "strengths": ["Clear DB constraint design"], "improvements": []},
        },
        {
            "seq": 2,
            "question": "How do you handle dead-letter retries?",
            "answer": "",
            "score": 0.0,
            "category": "technical",
            "evaluation": None,
        },
    ]
    report = build_deep_report(
        role="Backend Developer",
        company="FinPay",
        difficulty="medium",
        turns=turns,
        average=84.0,
    )
    assert report["questions_asked"] == 2
    assert report["questions_answered"] == 1
    assert report["questions_unanswered"] == 1
    assert report["unanswered_questions"] == [2]
    assert len(report["evidence_trail"]) == 2
    check = validate_report_consistency(report, turns)
    assert check["valid"] is True, check["issues"]


def test_interview_session_idor_isolation(client, make_user, make_plan, auth_headers, activate_subscription):
    u1 = make_user("owner_int@example.com")
    u2 = make_user("other_int@example.com")
    plan = make_plan(slug="int-idor", product_code=PRODUCT_INTERVIEW, interview_minutes=60)
    activate_subscription(u1.id, plan.id)
    activate_subscription(u2.id, plan.id)

    r = client.post(
        "/api/v1/interviews",
        headers=auth_headers("owner_int@example.com"),
        json={"job_role": "Data Engineer", "include_welcome": True},
    )
    assert r.status_code == 201
    sid = r.json()["session"]["id"]

    # Another user cannot read or finish u1's session
    g = client.get(f"/api/v1/interviews/{sid}", headers=auth_headers("other_int@example.com"))
    assert g.status_code == 404
    f = client.post(f"/api/v1/interviews/{sid}/finish", headers=auth_headers("other_int@example.com"))
    assert f.status_code == 404
