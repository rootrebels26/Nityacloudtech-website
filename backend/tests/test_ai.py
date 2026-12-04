"""AI Resume Builder and Interview Coach: quota, ownership and provider failure."""
from __future__ import annotations

import json

import pytest

from app.services.ai import AIProviderError, AIResult, set_provider


class FakeProvider:
    """Deterministic stand-in for DeepSeek — no network, no cost."""

    name = "fake"

    def __init__(self, fail: bool = False) -> None:
        self.fail = fail
        self.calls = 0

    def complete(self, system, user, *, temperature=0.4, max_tokens=1200, json_mode=False):
        self.calls += 1
        if self.fail:
            raise AIProviderError("simulated provider outage")

        text = user or ""
        if "interview questions" in text:
            payload = {
                "questions": [
                    {
                        "question": "Explain how you would design a daily ingestion pipeline.",
                        "category": "technical",
                        "focus": "Batch vs streaming trade-offs",
                    }
                ]
            }
        elif "Score the answer" in text:
            payload = {
                "score": 78,
                "technical": 80,
                "communication": 75,
                "clarity": 79,
                "strengths": ["Clear structure"],
                "improvements": ["Quantify the impact"],
                "ideal_answer": "Cover ingestion, storage, transformation and serving.",
            }
        elif "Average answer score" in text:
            payload = {
                "summary": "Solid technical foundation; sharpen impact statements.",
                "top_strengths": ["Structured answers"],
                "focus_areas": ["Metrics"],
                "practice_questions": ["How would you monitor a pipeline?"],
                "communication": 76,
                "technical": 82,
                "confidence": 70,
            }
        elif "applicant tracking" in text:
            payload = {
                "score": 72,
                "matched_keywords": ["python", "sql"],
                "missing_keywords": ["airflow"],
                "recommendations": ["Add Airflow experience"],
                "section_scores": {"summary": 70, "skills": 80, "experience": 68},
            }
        elif "Rewrite each bullet" in text:
            payload = {"bullets": ["Built X, improving Y by 20%"]}
        elif "professional summary" in text:
            payload = {"summary": "Data engineer with 4 years building reliable pipelines."}
        else:
            payload = {
                "summary": "Data engineer focused on reliable analytics platforms.",
                "skills": ["Python", "SQL", "Azure"],
                "experience": [
                    {"title": "Data Engineer", "company": "Acme", "bullets": ["Built pipelines"]}
                ],
                "projects": [],
            }
        return AIResult(
            text=json.dumps(payload), model="fake-1", prompt_tokens=10, completion_tokens=20
        )


@pytest.fixture()
def fake_ai():
    provider = FakeProvider()
    set_provider(provider)
    yield provider
    set_provider(None)


@pytest.fixture()
def failing_ai():
    provider = FakeProvider(fail=True)
    set_provider(provider)
    yield provider
    set_provider(None)


def _resume(client, headers, title="My Resume"):
    created = client.post(
        "/api/v1/resumes",
        headers=headers,
        json={"title": title, "target_role": "Data Engineer", "data": {"skills": ["SQL"]}},
    )
    assert created.status_code == 201, created.text
    return created.json()


# ------------------------------------------------------------------ resumes
def test_resume_is_scoped_to_its_owner(client, make_user, auth_headers, fake_ai):
    make_user("owner@example.com")
    make_user("stranger@example.com")
    owner = auth_headers("owner@example.com")
    stranger = auth_headers("stranger@example.com")

    resume = _resume(client, owner)

    assert client.get(f"/api/v1/resumes/{resume['id']}", headers=stranger).status_code == 404
    assert client.delete(f"/api/v1/resumes/{resume['id']}", headers=stranger).status_code == 404
    assert client.get("/api/v1/resumes", headers=stranger).json()["count"] == 0
    assert client.get(f"/api/v1/resumes/{resume['id']}", headers=owner).status_code == 200


def test_duplicate_and_delete_resume(client, make_user, auth_headers, fake_ai):
    make_user("dup.resume@example.com")
    headers = auth_headers("dup.resume@example.com")
    resume = _resume(client, headers, "Base")

    copy = client.post(f"/api/v1/resumes/{resume['id']}/duplicate", headers=headers)
    assert copy.status_code == 201
    assert copy.json()["title"].endswith("(copy)")

    assert client.delete(f"/api/v1/resumes/{resume['id']}", headers=headers).status_code == 200
    assert client.get(f"/api/v1/resumes/{resume['id']}", headers=headers).status_code == 404


def test_generation_consumes_exactly_one_credit(
    client, make_user, auth_headers, make_plan, activate_subscription, fake_ai
):
    user = make_user("gen@example.com")
    plan = make_plan(slug="resume-one-credit", resume_limit=1)
    activate_subscription(user.id, plan.id)
    headers = auth_headers("gen@example.com")
    resume = _resume(client, headers)

    first = client.post(f"/api/v1/resumes/{resume['id']}/generate", headers=headers)
    assert first.status_code == 200, first.text
    assert first.json()["usage"]["resumes_used"] == 1
    assert first.json()["resume"]["status"] == "completed"
    assert first.json()["resume"]["data"]["summary"]

    second = client.post(f"/api/v1/resumes/{resume['id']}/generate", headers=headers)
    assert second.status_code == 402
    assert second.json()["error"]["code"] == "QUOTA_EXCEEDED"


def test_generation_without_a_plan_is_blocked(client, make_user, auth_headers, fake_ai):
    make_user("noplan.ai@example.com")
    headers = auth_headers("noplan.ai@example.com")
    resume = _resume(client, headers)
    assert client.post(f"/api/v1/resumes/{resume['id']}/generate", headers=headers).status_code == 402


def test_provider_outage_does_not_burn_quota(
    client, make_user, auth_headers, make_plan, activate_subscription, failing_ai
):
    user = make_user("outage@example.com")
    plan = make_plan(slug="resume-outage", resume_limit=5)
    activate_subscription(user.id, plan.id)
    headers = auth_headers("outage@example.com")
    resume = _resume(client, headers)

    response = client.post(f"/api/v1/resumes/{resume['id']}/generate", headers=headers)
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "PROVIDER_UNAVAILABLE"

    usage = client.get("/api/v1/resumes/usage/summary", headers=headers).json()
    assert usage["resumes_used"] == 0


def test_ats_scoring_is_free(client, make_user, auth_headers, fake_ai):
    make_user("ats@example.com")
    headers = auth_headers("ats@example.com")
    resume = _resume(client, headers)

    response = client.post(
        f"/api/v1/resumes/{resume['id']}/ats",
        headers=headers,
        params={
            "job_description": (
                "We need Python, SQL and Airflow experience for a data platform team."
            )
        },
    )
    assert response.status_code == 200, response.text
    assert response.json()["score"] == 72.0
    assert "airflow" in [k.lower() for k in response.json()["missing_keywords"]]


# ------------------------------------------------------------------ interviews
def test_interview_requires_minutes(
    client, make_user, auth_headers, make_plan, activate_subscription, fake_ai
):
    user = make_user("nointerview@example.com")
    plan = make_plan(slug="no-minutes", product_code="RESUME_BUILDER", resume_limit=10)
    activate_subscription(user.id, plan.id)
    headers = auth_headers("nointerview@example.com")

    response = client.post(
        "/api/v1/interviews",
        headers=headers,
        json={"job_role": "Data Engineer", "duration_minutes": 30},
    )
    assert response.status_code == 402


def test_interview_end_to_end_bills_minutes(
    client, make_user, auth_headers, make_plan, activate_subscription, fake_ai, monkeypatch
):
    user = make_user("interview@example.com")
    plan = make_plan(
        slug="interview-minutes",
        product_code="INTERVIEW_COACH",
        resume_limit=None,
        interview_minutes=60,
    )
    activate_subscription(user.id, plan.id)
    headers = auth_headers("interview@example.com")

    started = client.post(
        "/api/v1/interviews",
        headers=headers,
        json={
            "job_role": "Data Engineer",
            "company": "Acme",
            "experience_level": "mid",
            "difficulty": "medium",
            "duration_minutes": 30,
        },
    )
    assert started.status_code == 201, started.text
    session_id = started.json()["session"]["id"]
    assert started.json()["question"]["seq"] == 1

    # Simulate 12 elapsed minutes instead of waiting for them.
    monkeypatch.setattr("app.api.v1.interviews._elapsed_minutes", lambda session: 12)

    answered = client.post(
        f"/api/v1/interviews/{session_id}/answer",
        headers=headers,
        json={"answer": "I would land data in a lakehouse, then transform with Spark."},
    )
    assert answered.status_code == 200, answered.text
    assert answered.json()["evaluation"]["score"] == 78.0
    assert answered.json()["next_question"]["seq"] == 2
    assert answered.json()["usage"]["minutes_used"] == 12

    finished = client.post(f"/api/v1/interviews/{session_id}/finish", headers=headers)
    assert finished.status_code == 200, finished.text
    body = finished.json()
    assert body["session"]["status"] == "completed"
    assert body["report"]["average_score"] == 78.0
    assert body["usage"]["minutes_used"] == 12
    assert body["usage"]["minutes_remaining"] == 48

    assert client.get("/api/v1/interviews", headers=headers).json()["count"] == 1


def test_interview_stops_when_quota_runs_out(
    client, make_user, auth_headers, make_plan, activate_subscription, fake_ai, monkeypatch
):
    user = make_user("tightminutes@example.com")
    plan = make_plan(
        slug="interview-tight",
        product_code="INTERVIEW_COACH",
        resume_limit=None,
        interview_minutes=5,
    )
    activate_subscription(user.id, plan.id)
    headers = auth_headers("tightminutes@example.com")

    started = client.post(
        "/api/v1/interviews",
        headers=headers,
        json={"job_role": "Data Engineer", "duration_minutes": 30},
    )
    session_id = started.json()["session"]["id"]

    # 20 elapsed minutes against a 5-minute allowance must stop the session.
    monkeypatch.setattr("app.api.v1.interviews._elapsed_minutes", lambda session: 20)
    response = client.post(
        f"/api/v1/interviews/{session_id}/answer",
        headers=headers,
        json={"answer": "Some answer"},
    )
    assert response.status_code == 402
    assert response.json()["error"]["code"] == "QUOTA_EXCEEDED"