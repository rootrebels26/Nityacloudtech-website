"""Automated PDF/DOCX synchronization regression tests.

Verifies shared A4 page dimensions, 42pt margins, design tokens, native Word
heading keep_with_next + bottom border rules, content parity, and multi-page
rasterization across Classic, Modern, and Minimal templates.
"""
from __future__ import annotations

import io
import unicodedata

import fitz
import pytest
from docx import Document

from app.services.resume.export import (
    PAGE_HEIGHT_MM,
    PAGE_MARGIN_PT,
    PAGE_WIDTH_MM,
    TEMPLATE_DESIGN_TOKENS,
    build_resume_docx,
    build_resume_pdf,
)

_SAMPLE_RESUME = {
    "contact": {
        "name": "Aarav Sharma",
        "email": "aarav.sharma@example.org",
        "phone": "+91 9876543210",
        "location": "Bengaluru, India",
        "linkedin": "https://linkedin.com/in/aarav-sharma",
        "github": "https://github.com/aarav-sharma",
    },
    "summary": "Backend and AI engineer building scalable FastAPI, MySQL, and LLM systems.",
    "skills": ["Python", "FastAPI", "MySQL", "Redis", "Docker", "PyTorch"],
    "experience": [
        {
            "title": "Senior Backend Engineer",
            "company": "Acme Cloud",
            "duration": "2023 - Present",
            "bullets": [
                "Architected low-latency REST APIs serving 2M daily requests.",
                "Reduced P99 database latency by 38% via indexing and Redis caching.",
            ],
        }
    ],
    "projects": [
        {
            "name": "Distributed Rate Limiter",
            "bullets": [
                "Implemented sliding-window token bucket in Python and Redis.",
                "Added JWT authentication and automated pytest integration suite.",
            ],
        },
        {
            "name": "AI Interview Coach",
            "bullets": [
                "Built structured resume extraction and adaptive follow-up engine.",
            ],
        },
    ],
    "education": [
        {"degree": "B.Tech CSE", "institution": "Example Institute of Tech", "year": "2019 - 2023"}
    ],
    "certifications": ["Cloud Foundations Certification"],
    "achievements": ["Winner, National Cloud Hackathon 2024"],
}


@pytest.mark.parametrize("tpl", list(TEMPLATE_DESIGN_TOKENS.keys()))
def test_pdf_and_docx_page_geometry_margins_and_parity(tpl: str):
    pdf_bytes = build_resume_pdf("Aarav Sharma", "AI & Backend Engineer", _SAMPLE_RESUME, template_id=tpl)
    docx_bytes = build_resume_docx("Aarav Sharma", "AI & Backend Engineer", _SAMPLE_RESUME, template_id=tpl)

    assert len(pdf_bytes) > 500
    assert len(docx_bytes) > 500

    # --- PDF checks ---
    pdf = fitz.open(stream=pdf_bytes, filetype="pdf")
    assert pdf.page_count >= 1
    p0 = pdf[0]
    w_mm = p0.rect.width * 25.4 / 72.0
    h_mm = p0.rect.height * 25.4 / 72.0
    assert abs(w_mm - PAGE_WIDTH_MM) < 1.0
    assert abs(h_mm - PAGE_HEIGHT_MM) < 1.0
    pdf_text = unicodedata.normalize("NFKC", "\n".join(pg.get_text("text") for pg in pdf))
    pix = p0.get_pixmap(dpi=96)
    assert pix.width > 100 and pix.height > 100
    pdf.close()

    # --- DOCX checks ---
    doc = Document(io.BytesIO(docx_bytes))
    sec = doc.sections[0]
    assert abs(sec.page_width.mm - PAGE_WIDTH_MM) < 1.0
    assert abs(sec.page_height.mm - PAGE_HEIGHT_MM) < 1.0
    for margin_attr in ("top_margin", "bottom_margin", "left_margin", "right_margin"):
        assert abs(getattr(sec, margin_attr).pt - PAGE_MARGIN_PT) < 1.0

    docx_text = "\n".join(p.text for p in doc.paragraphs)

    # Every section heading must keep_with_next and carry a native bottom border rule.
    section_headings = [
        p for p in doc.paragraphs
        if p.text.strip() in {
            "PROFESSIONAL SUMMARY", "SKILLS", "WORK EXPERIENCE",
            "PROJECTS", "EDUCATION", "CERTIFICATIONS", "ACHIEVEMENTS",
        }
    ]
    assert len(section_headings) == 7
    for hp in section_headings:
        assert hp.paragraph_format.keep_with_next is True
        assert "pBdr" in hp._p.xml

    # Content parity across both PDF and DOCX exports.
    for token in (
        "Aarav Sharma",
        "AI & Backend Engineer",
        "aarav.sharma@example.org",
        "FastAPI",
        "Senior Backend Engineer",
        "Acme Cloud",
        "Distributed Rate Limiter",
        "AI Interview Coach",
        "Example Institute of Tech",
        "Cloud Foundations Certification",
        "National Cloud Hackathon 2024",
    ):
        assert token in pdf_text, f"[{tpl}] Missing in PDF: {token}"
        assert token in docx_text, f"[{tpl}] Missing in DOCX: {token}"


def test_multipage_resume_exports_without_blank_pages():
    long_resume = dict(_SAMPLE_RESUME)
    long_resume["projects"] = [
        {
            "name": f"Enterprise System Project {i}",
            "bullets": [
                f"Designed microservice architecture component {i} with automated CI/CD.",
                f"Optimized SQL queries and Redis caching layer for module {i} reducing latency by 25%.",
                f"Implemented unit and integration tests using pytest for workflow {i}.",
            ],
        }
        for i in range(1, 14)
    ]
    pdf_bytes = build_resume_pdf("Aarav Sharma", "Principal Engineer", long_resume, template_id="modern")
    pdf = fitz.open(stream=pdf_bytes, filetype="pdf")
    assert pdf.page_count >= 2
    for pg in pdf:
        assert pg.get_text("text").strip(), "Unexpected blank page in multi-page PDF"
    pdf.close()

    docx_bytes = build_resume_docx("Aarav Sharma", "Principal Engineer", long_resume, template_id="modern")
    doc = Document(io.BytesIO(docx_bytes))
    docx_text = "\n".join(p.text for p in doc.paragraphs)
    for i in range(1, 14):
        assert f"Enterprise System Project {i}" in docx_text
