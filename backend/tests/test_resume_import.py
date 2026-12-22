"""Resume upload: PDF/DOCX extraction, validation, OCR fallback and ownership."""
from __future__ import annotations

import io

import pytest

from app.services.resume.parse import local_ats_score, parse_resume


@pytest.fixture(name="make_user")
def _entitled_make_user(make_user, make_plan, activate_subscription):
    import uuid

    plan = make_plan(slug=f"resume-import-{uuid.uuid4().hex[:6]}", product_code="RESUME_BUILDER", resume_limit=50)

    def _make(email: str, **kwargs):
        user = make_user(email, **kwargs)
        activate_subscription(user.id, plan.id)
        return user

    return _make

RESUME_LINES = [
    "Aarav Sharma",
    "aarav.sharma@example.com | +91 98765 43210",
    "linkedin.com/in/aaravsharma",
    "",
    "SUMMARY",
    "Backend engineer with four years of experience building FastAPI services "
    "and MySQL data models for fintech products.",
    "",
    "SKILLS",
    "Python, FastAPI, SQLAlchemy, MySQL, Docker, Redis",
    "",
    "EXPERIENCE",
    "Senior Backend Engineer at Fintech Labs",
    "2022 - Present",
    "- Cut p99 latency by 40% by adding indexes and caching",
    "- Led a team of 3 engineers",
    "",
    "EDUCATION",
    "B.Tech Computer Science, NIT Trichy, 2019",
]


def _make_pdf(lines: list[str]) -> bytes:
    import fitz

    document = fitz.open()
    page = document.new_page()
    y = 60
    for line in lines:
        page.insert_text((50, y), line, fontsize=11)
        y += 18
    data = document.tobytes()
    document.close()
    return data


def _make_docx(lines: list[str]) -> bytes:
    from docx import Document

    document = Document()
    for line in lines:
        document.add_paragraph(line)
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def test_parser_extracts_sections_without_inventing_anything():
    data = parse_resume("\n".join(RESUME_LINES))

    assert data["contact"]["name"] == "Aarav Sharma"
    assert data["contact"]["email"] == "aarav.sharma@example.com"
    assert "98765" in data["contact"]["phone"]
    assert "linkedin.com/in/aaravsharma" in data["contact"]["linkedin"]
    assert "FastAPI" in data["skills"]
    assert data["experience"][0]["title"].startswith("Senior Backend Engineer")
    assert data["experience"][0]["company"].startswith("Fintech Labs")
    assert any("40%" in bullet for bullet in data["experience"][0]["bullets"])
    # The date range is metadata, not an achievement bullet.
    assert not any("2022" in bullet for bullet in data["experience"][0]["bullets"])
    assert data["education"][0]["raw"].startswith("B.Tech")
    assert data["confidence"]["contact"] == 1.0
    # This sample has no projects section — it must be reported, not invented.
    assert data["missing_sections"] == ["projects"]


def test_parser_reports_missing_sections_instead_of_guessing():
    data = parse_resume("Some text with no structure at all.")
    assert data["contact"]["email"] == ""
    assert data["skills"] == []
    assert data["experience"] == []
    assert "contact" in data["missing_sections"]
    assert any("incomplete_sections" in warning for warning in data["warnings"])


def test_local_ats_score_uses_local_signals_only():
    data = parse_resume("\n".join(RESUME_LINES))
    score = local_ats_score(data, "Python FastAPI MySQL Docker Kubernetes")
    assert 0 <= score["score"] <= 100
    assert score["method"] == "local_heuristic"
    assert score["jd_match"]["matched"]
    assert "kubernetes" in score["jd_match"]["missing"]


def test_pdf_upload_is_imported_and_stored_privately(client, make_user, auth_headers):
    make_user("pdf.user@example.com")
    pdf = _make_pdf(RESUME_LINES)

    response = client.post(
        "/api/v1/resumes/import",
        files={"file": ("aarav.pdf", pdf, "application/pdf")},
        data={"title": "Aarav — backend"},
        headers=auth_headers("pdf.user@example.com"),
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["extraction"]["kind"] == "pdf"
    assert body["extraction"]["ocr_used"] is False
    assert body["resume"]["data"]["contact"]["email"] == "aarav.sharma@example.com"
    assert body["ats"]["method"] == "local_heuristic"
    assert body["resume"]["title"] == "Aarav — backend"

    # The original is downloadable by its owner.
    source = client.get(
        f"/api/v1/resumes/{body['resume']['id']}/source",
        headers=auth_headers("pdf.user@example.com"),
    )
    assert source.status_code == 200
    assert source.content.startswith(b"%PDF-")


def test_docx_upload_is_imported(client, make_user, auth_headers):
    make_user("docx.user@example.com")
    docx = _make_docx(RESUME_LINES)

    response = client.post(
        "/api/v1/resumes/import",
        files={
            "file": (
                "aarav.docx",
                docx,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        headers=auth_headers("docx.user@example.com"),
    )
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["extraction"]["kind"] == "docx"
    assert "FastAPI" in body["resume"]["data"]["skills"]


@pytest.mark.parametrize(
    "filename,payload",
    [
        ("resume.txt", b"plain text resume"),
        ("resume.pdf", b"not really a pdf"),
        ("resume.docx", b"PK\x03\x04broken-zip-content"),
    ],
)
def test_invalid_documents_are_rejected(
    client, make_user, auth_headers, filename, payload
):
    make_user(f"bad.{filename.replace('.', '-')}@example.com")
    response = client.post(
        "/api/v1/resumes/import",
        files={"file": (filename, payload, "application/octet-stream")},
        headers=auth_headers(f"bad.{filename.replace('.', '-')}@example.com"),
    )
    assert response.status_code == 422, response.text
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_empty_upload_is_rejected(client, make_user, auth_headers):
    make_user("empty.user@example.com")
    response = client.post(
        "/api/v1/resumes/import",
        files={"file": ("resume.pdf", b"", "application/pdf")},
        headers=auth_headers("empty.user@example.com"),
    )
    assert response.status_code == 422


def test_scanned_pdf_reports_ocr_status_instead_of_inventing_text(
    client, make_user, auth_headers
):
    """A blank page has no text layer: the API must say so, never fabricate."""
    import fitz

    make_user("scan.user@example.com")
    document = fitz.open()
    document.new_page()  # no text drawn at all
    blank = document.tobytes()
    document.close()

    response = client.post(
        "/api/v1/resumes/import",
        files={"file": ("scan.pdf", blank, "application/pdf")},
        headers=auth_headers("scan.user@example.com"),
    )
    assert response.status_code == 422, response.text
    details = response.json()["error"]["details"]
    joined = " ".join(details.get("warnings", []))
    assert "ocr_unavailable" in joined or "no_text_layer" in joined


def test_imported_resume_is_owner_scoped(client, make_user, auth_headers):
    make_user("owner.resume@example.com")
    make_user("intruder.resume@example.com")
    pdf = _make_pdf(RESUME_LINES)

    created = client.post(
        "/api/v1/resumes/import",
        files={"file": ("owner.pdf", pdf, "application/pdf")},
        headers=auth_headers("owner.resume@example.com"),
    )
    assert created.status_code == 201
    resume_id = created.json()["resume"]["id"]

    denied = client.get(
        f"/api/v1/resumes/{resume_id}/source",
        headers=auth_headers("intruder.resume@example.com"),
    )
    assert denied.status_code == 404

    leak = client.get(
        f"/api/v1/resumes/{resume_id}",
        headers=auth_headers("intruder.resume@example.com"),
    )
    assert leak.status_code == 404

