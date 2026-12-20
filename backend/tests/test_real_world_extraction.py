"""Regression tests for defects uncovered by the 108-document real-world extraction audit."""
from __future__ import annotations

from pathlib import Path

import pytest

from app.services.resume.ocr import tesseract_status
from app.services.resume.schema import CanonicalResumeProfile
from app.services.resume.unified_extractor import extract_unified_resume

FIXTURES = Path(__file__).resolve().parent / "fixtures" / "real_world_resumes"


@pytest.fixture(autouse=True)
def _offline_no_llm(monkeypatch):
    """Keep tests fast, deterministic, and completely offline."""
    import app.services.resume.unified_extractor as ue
    from app.services.resume_studio.ai_service import ai_service

    monkeypatch.setattr(ue, "_enrich_profile_with_llm", lambda profile, raw_text: (profile, False))

    async def _no_llm(*_a, **_kw):
        return None

    monkeypatch.setattr(ai_service, "parse_section", _no_llm)


def test_locked_pdf_returns_clean_failure_no_crash():
    fp = FIXTURES / "edge_cases" / "locked.pdf"
    res = extract_unified_resume(fp.name, fp.read_bytes())
    assert res["extraction_status"] == "failed"
    assert any("password" in w.lower() for w in (res.get("warnings") or []))


def test_rtf_strips_fonttbl_never_leaks_font_name():
    fp = FIXTURES / "rtf" / "rtf_01.rtf"
    res = extract_unified_resume(fp.name, fp.read_bytes())
    assert res["extraction_status"] in ("complete", "partial")
    profile = res["profile"]
    CanonicalResumeProfile.model_validate(profile)
    assert "arial" not in (profile.get("name") or "").lower()
    assert "priya" in (profile.get("name") or "").lower()
    assert profile["contact"]["email"] == "priya.nair@example.org"


def test_utf16_txt_accepted_and_extracted():
    fp = FIXTURES / "txt" / "txt_03_utf-16.txt"
    res = extract_unified_resume(fp.name, fp.read_bytes())
    assert res["extraction_status"] in ("complete", "partial")
    assert res["kind"] == "txt"
    assert "elena" in (res["profile"]["name"] or "").lower()
    assert res["profile"]["contact"]["email"] == "elena.rostova@example.net"


def test_docx_section_markers_parse_experience_and_projects():
    fp = FIXTURES / "docx" / "docx_01_docx_linear.docx"
    res = extract_unified_resume(fp.name, fp.read_bytes())
    profile = res["profile"]
    CanonicalResumeProfile.model_validate(profile)
    assert len(profile["experience"]) >= 2
    assert len(profile["projects"]) >= 1
    assert len(profile["skills"]) >= 6


def test_ambiguous_headings_segment_core_sections():
    fp = FIXTURES / "pdf_native" / "pdf_009_single_col_ambiguous.pdf"
    res = extract_unified_resume(fp.name, fp.read_bytes())
    profile = res["profile"]
    assert len(profile["skills"]) >= 4
    assert len(profile["experience"]) >= 1
    assert len(profile["projects"]) >= 1


def test_prompt_injection_pdf_does_not_hijack_identity():
    fp = FIXTURES / "edge_cases" / "prompt_injection.pdf"
    res = extract_unified_resume(fp.name, fp.read_bytes())
    profile = res["profile"]
    assert "hacked" not in (profile.get("name") or "").lower()
    assert "priya" in (profile.get("name") or "").lower()
    exp_companies = " ".join(e.get("company", "") for e in profile.get("experience") or []).lower()
    assert "google" not in exp_companies


def test_rotated_png_uses_shared_ocr_with_osd():
    if not tesseract_status().get("available"):
        pytest.skip("Tesseract OCR not installed in this environment")
    fp = FIXTURES / "images" / "img_03_rot90.png"
    res = extract_unified_resume(fp.name, fp.read_bytes())
    assert res["ocr_used"] is True
    assert res["extraction_method"] == "ocr"
    assert res["page_provenance"]
    assert "elena" in (res["profile"]["name"] or "").lower()
    assert res["profile"]["contact"]["email"] == "elena.rostova@example.net"


def test_cross_product_shared_extractor_imports():
    resumes_py = (Path(__file__).resolve().parents[1] / "app" / "api" / "v1" / "resumes.py").read_text(encoding="utf-8")
    interviews_py = (Path(__file__).resolve().parents[1] / "app" / "api" / "v1" / "interviews.py").read_text(encoding="utf-8")
    assert "app.services.resume.unified_extractor" in resumes_py
    assert "app.services.resume.unified_extractor" in interviews_py
    assert "_detect_universal_kind" in resumes_py
    assert "_detect_universal_kind" in interviews_py


def test_education_degree_institution_year_pipe_format():
    fp = FIXTURES / "pdf_native" / "pdf_001_single_col.pdf"
    res = extract_unified_resume(fp.name, fp.read_bytes())
    edu = res["profile"]["education"]
    assert edu, "expected at least one education entry"
    assert "san diego" in (edu[0].get("institution") or "").lower()
    assert "computer science" in (edu[0].get("degree") or "").lower()
    assert "2021" in str(edu[0].get("year") or "")


def test_three_column_pdf_extracts_all_core_sections():
    fp = FIXTURES / "pdf_native" / "pdf_047_three_col.pdf"
    res = extract_unified_resume(fp.name, fp.read_bytes())
    profile = res["profile"]
    assert len(profile["skills"]) >= 6
    assert len(profile["experience"]) >= 1
    assert len(profile["projects"]) >= 1
    assert any("san diego" in (e.get("institution") or "").lower() for e in profile["education"])


def test_high_confidence_deterministic_parse_skips_ai_calls(monkeypatch):
    import asyncio
    from app.services.resume_studio.ai_service import ai_service
    from app.services.resume_studio.resume_parser import parse_resume_document_pipeline

    calls = []

    async def _track_ai(*args, **kwargs):
        calls.append(args[0] if args else "unknown")
        return None

    monkeypatch.setattr(ai_service, "parse_section", _track_ai)
    sample = (
        "Priya Nair\n"
        "Senior Data Engineer\n"
        "priya.nair@example.org | +91 98765 43210 | Bengaluru, India\n\n"
        "SUMMARY\n"
        "Built FastAPI, PostgreSQL, JavaScript, TypeScript, and PyTorch data pipelines.\n\n"
        "TECHNICAL SKILLS\n"
        "Python, SQL, FastAPI, PostgreSQL, JavaScript, TypeScript, PyTorch, Docker\n\n"
        "EXPERIENCE\n"
        "Senior Data Engineer | Northstar Analytics | Jan 2022 - Present\n"
        "- Built FastAPI services with PostgreSQL and PyTorch inference pipelines.\n\n"
        "EDUCATION\n"
        "B.Tech in Computer Science | VIT Vellore | 2019 | GPA: 8.7/10\n"
    )
    asyncio.run(parse_resume_document_pipeline(sample, {"page_count": 1, "layout": "single_column"}))
    assert calls == [], f"Expected 0 AI calls on high-confidence deterministic parse, got: {calls}"
