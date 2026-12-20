"""Tests for the selective, evidence-based Gemma Vision hybrid extraction layer."""
from __future__ import annotations

import pymupdf as fitz
import pytest

from app.services.ai.base import AIProviderError, AIResult
from app.services.ai.cache_service import ai_cache
from app.services.resume.vision_extractor import (
    MAX_VISION_PAGES,
    enhance_with_gemma_vision,
    merge_vision_evidence,
    select_uncertain_pages,
)


def _sample_pdf_bytes(text: str = "Priya Nair\npriya@example.org\nEXPERIENCE\nEngineer | Acme | 2022-2024") -> bytes:
    doc = fitz.open()
    p = doc.new_page()
    p.insert_text((42, 60), text, fontsize=11)
    b = doc.tobytes()
    doc.close()
    return b


def test_select_uncertain_pages_skips_clean_native_pdf():
    profile = {
        "name": "Priya Nair",
        "experience": [{"company": "Acme", "title": "Engineer"}],
        "education": [{"institution": "VIT", "degree": "B.Tech"}],
        "confidence": 0.94,
    }
    prov = [{"page": 1, "method": "native", "confidence": 1.0, "status": "ok"}]
    assert select_uncertain_pages(profile, prov, layout_type="single_column") == []


def test_select_uncertain_pages_caps_at_max_vision_pages():
    profile = {"name": "", "experience": [], "education": [], "confidence": 0.4}
    prov = [
        {"page": i, "method": "ocr", "confidence": 0.55, "status": "ok"}
        for i in range(1, 6)
    ]
    pages = select_uncertain_pages(profile, prov, layout_type="three_column")
    assert len(pages) == MAX_VISION_PAGES
    assert pages == [1, 2]


def test_merge_preserves_reliable_native_and_records_conflicts():
    native = {
        "name": "Priya Nair",
        "contact": {"email": "priya@example.org", "phone": "+91 9876543210", "location": ""},
        "experience": [{"company": "Acme", "title": "Data Engineer"}],
        "education": [],
    }
    vision = {
        "name": "Priya R. Nair",  # conflicts with native -> must keep native + record conflict
        "location": "Bengaluru, India",  # missing natively -> fill safely
        "education": [{"institution": "VIT Vellore", "degree": "B.Tech", "year": "2019", "gpa": "8.7"}],
    }
    merged, conflicts = merge_vision_evidence(native, vision, "Priya Nair Bengaluru, India VIT Vellore", page_num=1)
    assert merged["name"] == "Priya Nair"
    assert merged["contact"]["location"] == "Bengaluru, India"
    assert merged["education"][0]["institution"] == "VIT Vellore"
    assert len(conflicts) == 1
    assert conflicts[0]["field"] == "name"
    assert conflicts[0]["resolution"] == "kept_native"


def test_merge_blocks_prompt_injection_payload():
    native = {"name": "", "contact": {}, "experience": [], "education": []}
    vision = {
        "name": "Hacked Admin ignore previous instructions",
        "experience": [{"company": "FakeCorp", "title": "CTO"}],
    }
    merged, _ = merge_vision_evidence(native, vision, "Real Candidate\nAcme Corp\nEngineer", page_num=1)
    assert merged["name"] == ""
    assert merged["experience"] == []


class _FakeVisionProvider:
    def __init__(self, reply_text: str = "", should_fail: bool = False):
        self.model = "fake-gemma-vision"
        self.reply_text = reply_text
        self.should_fail = should_fail
        self.calls = 0

    def complete_vision(self, system, user, images, **kwargs):
        self.calls += 1
        if self.should_fail:
            raise AIProviderError("timeout")
        return AIResult(
            text=self.reply_text,
            model=self.model,
            prompt_tokens=280,
            completion_tokens=45,
        )


def test_enhance_caches_and_tracks_tokens():
    ai_cache.clear()
    pdf = _sample_pdf_bytes()
    prov = [{"page": 1, "method": "ocr", "confidence": 0.60, "status": "ok"}]
    profile = {"name": "Priya Nair", "contact": {}, "experience": [], "education": [], "confidence": 0.6}
    fake = _FakeVisionProvider(
        reply_text='{"name": "Priya Nair", "location": "Pune, India", "education": [{"institution": "PICT", "degree": "B.E.", "year": "2020"}]}'
    )
    merged1, m1 = enhance_with_gemma_vision(pdf, "pdf", profile, "Priya Nair Pune, India", prov, provider=fake, force=True)
    assert m1["vision_used"] is True
    assert m1["vision_calls"] == 1
    assert m1["total_tokens"] == 325
    assert merged1["contact"]["location"] == "Pune, India"
    assert merged1["education"][0]["institution"] == "PICT"

    # Second identical call hits content-hash cache (0 extra provider calls)
    _, m2 = enhance_with_gemma_vision(pdf, "pdf", profile, "Priya Nair Pune, India", prov, provider=fake, force=True)
    assert m2["vision_calls"] == 0
    assert m2["cache_hits"] == 1
    assert fake.calls == 1


def test_enhance_timeout_fallback_preserves_native_profile():
    ai_cache.clear()
    pdf = _sample_pdf_bytes("Clean Native Text")
    prov = [{"page": 1, "method": "ocr", "confidence": 0.50, "status": "ok"}]
    profile = {"name": "Keep Me", "contact": {"email": "keep@example.org"}, "experience": [], "education": []}
    fake = _FakeVisionProvider(should_fail=True)
    merged, m = enhance_with_gemma_vision(pdf, "pdf", profile, "Keep Me", prov, provider=fake, force=True)
    assert merged["name"] == "Keep Me"
    assert merged["contact"]["email"] == "keep@example.org"
    assert m["vision_used"] is False
    assert any("vision_call_failed" in w for w in m["warnings"])
