"""Tests for AI Resume Builder intelligence: grounded summary, role suggestions, 1/2/auto fit, and dynamic ATS."""
from __future__ import annotations

import pytest


@pytest.fixture(name="make_user")
def _entitled_make_user(make_user, make_plan, activate_subscription):
    import uuid

    plan = make_plan(slug=f"resume-intel-{uuid.uuid4().hex[:6]}", product_code="RESUME_BUILDER", resume_limit=50)

    def _make(email: str, **kwargs):
        user = make_user(email, **kwargs)
        activate_subscription(user.id, plan.id)
        return user

    return _make


def _sample_resume(dense: bool = False) -> dict:
    projects = [
        {
            "name": "Lakehouse Observability Engine",
            "description": "Built automated schema drift detector across 120 Delta Lake tables.",
            "technologies": ["Python", "PySpark", "Delta Lake", "FastAPI"],
            "highlights": ["Cut detection latency from 45m to 3m."],
        },
        {
            "name": "Real-Time Clickstream Router",
            "description": "Streamed 15k events/sec into partitioned parquet sinks.",
            "technologies": ["Kafka", "Python", "Redis"],
            "highlights": ["Achieved 99.95% ingestion uptime."],
        },
    ]
    exp = [
        {
            "company": "CloudScale",
            "position": "Data Engineer",
            "responsibilities": [
                "Built incremental ETL pipelines processing 40GB daily.",
                "Optimized Spark joins reducing runtime by 32%.",
            ],
        }
    ]
    if dense:
        for i in range(5):
            projects.append({
                "name": f"Extra Platform Project {i}",
                "description": "Designed scalable distributed data pipeline with automated monitoring and CI/CD tests across multi-region clusters.",
                "technologies": ["Python", "Docker", "PostgreSQL"],
                "highlights": ["Handled 50k requests/min with zero downtime.", "Reduced query p95 latency by 40%."],
            })
            exp.append({
                "company": f"Enterprise Corp {i}",
                "position": "Senior Engineer",
                "responsibilities": [
                    "Led migration of legacy batch workloads to cloud-native lakehouse architecture with full observability.",
                    "Mentored 4 junior engineers and instituted automated schema contract testing.",
                ],
            })

    return {
        "personalInfo": {
            "fullName": "Aarav Mehta",
            "email": "aarav@example.org",
            "phone": "+91 9876543210",
            "location": "Bengaluru, India",
            "professionalTitle": "Data Engineer",
        },
        "professionalSummary": "Data engineer building reliable lakehouse pipelines. Experienced with Spark and Kafka. Passionate about observability.",
        "experience": exp,
        "projects": projects,
        "education": [{"institution": "NIT Surathkal", "degree": "B.Tech CS", "cgpa": "8.7"}],
        "skills": [
            {"categoryName": "Languages", "items": ["Python", "SQL"]},
            {"categoryName": "Data", "items": ["PySpark", "Delta Lake", "Kafka", "FastAPI", "Redis"]},
        ],
        "certifications": [],
    }


def test_grounded_summary_lengths_and_no_hallucination(client, make_user, auth_headers):
    make_user("studio_intel_sum@example.com")
    headers = auth_headers("studio_intel_sum@example.com")
    resume = _sample_resume()

    for length in ("short", "standard", "detailed"):
        res = client.post(
            "/api/v1/resumes/studio/generate-summary",
            headers=headers,
            json={
                "personal_info": resume["personalInfo"],
                "target_role": "Data Engineer",
                "experience": resume["experience"],
                "projects": resume["projects"],
                "skills": resume["skills"],
                "education": resume["education"],
                "length": length,
            },
        )
        assert res.status_code == 200, res.text
        data = res.json()["data"]
        assert data["summary"]
        assert data["length"] == length
        # Never invent certifications when none exist
        assert "aws certified" not in data["summary"].lower()


def test_suggest_roles_from_actual_profile(client, make_user, auth_headers):
    make_user("studio_intel_roles@example.com")
    headers = auth_headers("studio_intel_roles@example.com")
    res = client.post(
        "/api/v1/resumes/studio/suggest-roles",
        headers=headers,
        json={"resume_data": _sample_resume(), "top_k": 5},
    )
    assert res.status_code == 200, res.text
    roles = res.json()["data"]["roles"]
    assert len(roles) >= 2
    top_roles = [r["role"] for r in roles]
    assert "Data Engineer" in top_roles
    first = roles[0]
    assert first["supporting_skills"]
    assert first["why_it_matches"]


def test_intelligent_1page_2page_and_autofit(client, make_user, auth_headers):
    make_user("studio_intel_fit@example.com")
    headers = auth_headers("studio_intel_fit@example.com")

    # 1. Dense resume forced to 1_page recommends 2 pages without shrinking below 0.88
    dense = _sample_resume(dense=True)
    r1 = client.post(
        "/api/v1/resumes/studio/smart-condense",
        headers=headers,
        json={"resume_data": dense, "target_pages": 1, "mode": "1_page"},
    )
    assert r1.status_code == 200, r1.text
    b1 = r1.json()
    assert b1["layout_analysis"]["recommend_two_pages"] is True
    assert b1["data"]["preferences"]["fontScale"] >= 0.88
    assert len(b1["data"]["projects"]) == len(dense["projects"])

    # 2. Auto mode picks 2 pages for dense resume
    r_auto = client.post(
        "/api/v1/resumes/studio/smart-condense",
        headers=headers,
        json={"resume_data": dense, "target_pages": 1, "mode": "auto"},
    )
    assert r_auto.status_code == 200
    assert r_auto.json()["layout_analysis"]["effective_pages"] == 2

    # 3. Sparse resume forced to 2_pages flags underutilized_second_page
    sparse = _sample_resume(dense=False)
    r2 = client.post(
        "/api/v1/resumes/studio/smart-condense",
        headers=headers,
        json={"resume_data": sparse, "target_pages": 2, "mode": "2_pages"},
    )
    assert r2.status_code == 200
    assert r2.json()["layout_analysis"]["underutilized_second_page"] is True


def test_dynamic_ats_recalculates_with_jd_and_edits(client, make_user, auth_headers):
    make_user("studio_intel_ats@example.com")
    headers = auth_headers("studio_intel_ats@example.com")
    resume = _sample_resume()

    r_base = client.post(
        "/api/v1/resumes/studio/ats",
        headers=headers,
        json={
            "resume_data": resume,
            "job_description": "Looking for a Data Engineer with PySpark, Delta Lake, Kafka, Terraform, Kubernetes.",
        },
    )
    assert r_base.status_code == 200
    base_data = r_base.json()["data"]
    assert "compatibility_score" in base_data

    # Adding missing skills genuinely present updates the ATS score
    resume["skills"][1]["items"].extend(["Terraform", "Kubernetes"])
    r_updated = client.post(
        "/api/v1/resumes/studio/ats",
        headers=headers,
        json={
            "resume_data": resume,
            "job_description": "Looking for a Data Engineer with PySpark, Delta Lake, Kafka, Terraform, Kubernetes.",
        },
    )
    assert r_updated.status_code == 200
    assert r_updated.json()["data"]["compatibility_score"] >= base_data["compatibility_score"]
