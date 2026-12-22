"""Integration tests for AI Resume Studio endpoints: auth, parsing, validation, ATS, condense, ownership."""
from __future__ import annotations

import fitz
import pytest


@pytest.fixture(name="make_user")
def _entitled_make_user(make_user, make_plan, activate_subscription):
    import uuid

    plan = make_plan(slug=f"resume-studio-{uuid.uuid4().hex[:6]}", product_code="RESUME_BUILDER", resume_limit=50)

    def _make(email: str, **kwargs):
        user = make_user(email, **kwargs)
        activate_subscription(user.id, plan.id)
        return user

    return _make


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


SAMPLE_RESUME = [
    "Priya Sharma",
    "priya.sharma@example.com | +91 98765 43210 | Bengaluru, India",
    "linkedin.com/in/priyasharma",
    "",
    "SUMMARY",
    "Cloud Data Engineer with 4 years of experience in Python, AWS, Spark, and Snowflake.",
    "",
    "EXPERIENCE",
    "Data Engineer at CloudScale Labs",
    "Jan 2022 - Present",
    "- Built Spark ETL pipelines processing 2TB/day with 99.9% SLA",
    "- Reduced Snowflake warehouse compute cost by 35%",
    "",
    "EDUCATION",
    "B.Tech Computer Science, 2020",
    "",
    "SKILLS",
    "Python, SQL, AWS, Apache Spark, Snowflake, Docker",
]


def test_studio_endpoints_require_authentication(client):
    assert client.post("/api/v1/resumes/studio/ats", json={"resume_data": {}}).status_code == 401
    assert client.post("/api/v1/resumes/studio/smart-condense", json={"resume_data": {}, "target_pages": 1}).status_code == 401
    assert client.post("/api/v1/resumes/studio/improve-bullet", json={"bullet": "Built ETL pipeline"}).status_code == 401
    assert client.post("/api/v1/resumes/studio/generate-summary", json={"target_role": "Data Engineer"}).status_code == 401
    assert client.post("/api/v1/resumes/studio/parse", files={"file": ("r.txt", b"hello", "text/plain")}).status_code == 401


def test_studio_parse_pdf_and_txt(client, make_user, auth_headers):
    make_user("studio.user@example.com")
    headers = auth_headers("studio.user@example.com")

    pdf_bytes = _make_pdf(SAMPLE_RESUME)
    res = client.post(
        "/api/v1/resumes/studio/parse",
        files={"file": ("priya_resume.pdf", pdf_bytes, "application/pdf")},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["success"] is True
    rd = body["data"]["resume_data"]
    assert rd["personalInfo"]["email"] == "priya.sharma@example.com"
    assert len(rd["experience"]) >= 1

    txt_bytes = "\n".join(SAMPLE_RESUME).encode("utf-8")
    res_txt = client.post(
        "/api/v1/resumes/studio/parse",
        files={"file": ("priya_resume.txt", txt_bytes, "text/plain")},
        headers=headers,
    )
    assert res_txt.status_code == 200, res_txt.text
    assert res_txt.json()["data"]["resume_data"]["personalInfo"]["email"] == "priya.sharma@example.com"


def test_studio_parse_rejects_malicious_or_invalid_files(client, make_user, auth_headers):
    make_user("sec.user@example.com")
    headers = auth_headers("sec.user@example.com")

    # Executable signature disguised as .txt
    res_exe = client.post(
        "/api/v1/resumes/studio/parse",
        files={"file": ("payload.txt", b"MZ\x90\x00not_a_resume", "text/plain")},
        headers=headers,
    )
    assert res_exe.status_code == 422

    # Fake PDF header
    res_fake_pdf = client.post(
        "/api/v1/resumes/studio/parse",
        files={"file": ("fake.pdf", b"NOT_A_PDF", "application/pdf")},
        headers=headers,
    )
    assert res_fake_pdf.status_code == 422

    # Disallowed extension
    res_bad_ext = client.post(
        "/api/v1/resumes/studio/parse",
        files={"file": ("script.sh", b"echo hi", "text/plain")},
        headers=headers,
    )
    assert res_bad_ext.status_code == 422


def test_studio_ats_condense_and_ai_helpers(client, make_user, auth_headers):
    make_user("ats.user@example.com")
    headers = auth_headers("ats.user@example.com")

    sample = {
        "personalInfo": {
            "fullName": "Priya Sharma",
            "professionalTitle": "Data Engineer",
            "email": "priya@example.com",
            "phone": "+91 9876543210",
            "location": "Bengaluru, India",
        },
        "professionalSummary": "First sentence. Second sentence. Third sentence.",
        "experience": [
            {
                "company": "CloudScale",
                "position": "Data Engineer",
                "responsibilities": ["Built Spark ETL pipelines processing 2TB/day"],
            }
        ],
        "education": [{"institution": "NIT", "degree": "B.Tech", "fieldOfStudy": "CS"}],
        "skills": [{"categoryName": "Cloud", "items": ["Python", "AWS", "Spark"]}],
        "projects": [],
    }

    ats = client.post(
        "/api/v1/resumes/studio/ats",
        json={"resume_data": sample, "job_description": "Looking for Python AWS Spark engineer"},
        headers=headers,
    )
    assert ats.status_code == 200, ats.text
    assert ats.json()["data"]["compatibility_score"] >= 0

    condense = client.post(
        "/api/v1/resumes/studio/smart-condense",
        json={"resume_data": sample, "target_pages": 1},
        headers=headers,
    )
    assert condense.status_code == 200, condense.text
    assert condense.json()["data"]["preferences"]["fontScale"] == 0.9

    bullet = client.post(
        "/api/v1/resumes/studio/improve-bullet",
        json={"bullet": "Built Spark ETL pipelines", "target_role": "Data Engineer"},
        headers=headers,
    )
    assert bullet.status_code == 200, bullet.text
    assert len(bullet.json()["data"]["variants"]) >= 1


def test_resume_crud_cross_user_isolation(client, make_user, auth_headers):
    make_user("owner.a@example.com")
    make_user("other.b@example.com")
    headers_a = auth_headers("owner.a@example.com")
    headers_b = auth_headers("other.b@example.com")

    created = client.post(
        "/api/v1/resumes",
        json={"title": "Owner A Resume", "template_id": "ats-classic", "data": {"personalInfo": {"fullName": "Owner A"}}},
        headers=headers_a,
    )
    assert created.status_code == 201
    rid = created.json()["id"]

    # Owner B cannot read, update, or delete Owner A's resume
    assert client.get(f"/api/v1/resumes/{rid}", headers=headers_b).status_code == 404
    assert client.patch(f"/api/v1/resumes/{rid}", json={"title": "Hacked"}, headers=headers_b).status_code == 404
    assert client.delete(f"/api/v1/resumes/{rid}", headers=headers_b).status_code == 404

    # Owner A can read and delete
    assert client.get(f"/api/v1/resumes/{rid}", headers=headers_a).status_code == 200
    assert client.delete(f"/api/v1/resumes/{rid}", headers=headers_a).status_code == 200
