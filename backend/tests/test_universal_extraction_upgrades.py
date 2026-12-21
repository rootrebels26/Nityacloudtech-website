"""Regression tests for universal extraction upgrades (Stages C & D).

Covers: fuzzy OCR social-link recovery, location extraction from merged
contact lines, right-sidebar section separation, certification heading
protection, deepened provenance, knowledge-graph inferred edges and
contradiction detection, and canonical schema section completeness.
"""
from __future__ import annotations

from app.services.resume.extract import recover_ocr_social_links
from app.services.resume.parse import _contact, _looks_like_location_segment
from app.services.resume.schema import CanonicalResumeProfile, build_field_provenance
from app.services.resume.knowledge_graph import build_resume_knowledge_graph, _detect_contradictions
from app.services.resume.extraction_quality import evaluate_extraction_quality
from app.services.resume_studio.section_segmenter import SectionSegmenter


# ---------------------------------------------------------------------------
# Fuzzy OCR social-link recovery
# ---------------------------------------------------------------------------

def test_recover_ocr_social_links_space_broken_urls():
    text = (
        "Priya Nair linkedin.com/in/priya nair-data github.com/priyanair-de "
        "email priya@x.org"
    )
    out = recover_ocr_social_links(text)
    assert out["linkedin"] == "https://linkedin.com/in/priyanair-data"
    assert out["github"] == "https://github.com/priyanair-de"


def test_recover_ocr_social_links_mangled_keywords():
    text = "Contact: Linked In  com/in/marcuschen-dev | Git hub.com/marcuschen"
    out = recover_ocr_social_links(text)
    assert "linkedin.com/in/marcuschen-dev" in out["linkedin"]
    assert "github.com/marcuschen" in out["github"]


def test_recover_ocr_social_links_no_false_positives():
    assert recover_ocr_social_links("nothing here") == {"linkedin": "", "github": ""}
    assert recover_ocr_social_links("") == {"linkedin": "", "github": ""}


# ---------------------------------------------------------------------------
# Location extraction
# ---------------------------------------------------------------------------

def test_location_segment_detection():
    assert _looks_like_location_segment("San Francisco, CA")
    assert _looks_like_location_segment("Madrid, Spain")
    assert _looks_like_location_segment("Bengaluru, India")
    assert not _looks_like_location_segment("Senior Data Engineer, Full Stack")
    assert not _looks_like_location_segment("Python, SQL")


def test_contact_extracts_location_from_merged_line():
    text = """Priya Nair
Senior Data Engineer
priya.nair@example.org | +91 98765 43210 | Bengaluru, India | linkedin.com/in/priyanair-data | github.com/priyanair-de

SUMMARY
Data engineer.
"""
    c = _contact(text, [
        "Priya Nair",
        "Senior Data Engineer",
        "priya.nair@example.org | +91 98765 43210 | Bengaluru, India | linkedin.com/in/priyanair-data | github.com/priyanair-de",
    ])
    assert c["location"] == "Bengaluru, India"
    assert c["email"] == "priya.nair@example.org"
    assert "linkedin.com" in c["linkedin"]
    assert "github.com" in c["github"]


# ---------------------------------------------------------------------------
# Section segmentation: right-sidebar + certification headings
# ---------------------------------------------------------------------------

def test_right_sidebar_projects_separated_from_experience():
    text = """SUMMARY
Security architect specializing in Zero Trust.

EXPERIENCE
Cloud Security Architect - Lumière Digital
Jan 2020 - Present
- Hardened 40+ AWS accounts with Terraform guardrails.

PROJECTS
IAM Drift Scanner (Python, Terraform, AWS)
- Daily policy drift analyzer opening remediation tickets.
"""
    blocks = SectionSegmenter.segment(text)
    types = [b["section_type"] for b in blocks]
    assert "experience" in types
    assert "projects" in types
    proj = next(b for b in blocks if b["section_type"] == "projects")
    assert "IAM Drift Scanner" in proj["text"]
    exp = next(b for b in blocks if b["section_type"] == "experience")
    assert "Hardened 40+ AWS accounts" in exp["text"]


def test_certification_items_do_not_steal_heading():
    text = """CERTIFICATIONS
CISSP
AWS Certified Security - Specialty
PMP
"""
    blocks = SectionSegmenter.segment(text)
    types = [b["section_type"] for b in blocks]
    assert "certifications" in types
    cert = next(b for b in blocks if b["section_type"] == "certifications")
    assert "CISSP" in cert["text"]
    assert "AWS Certified Security - Specialty" in cert["text"]
    assert "PMP" in cert["text"]


def test_heading_only_section_is_kept():
    text = """EXPERIENCE
Senior Engineer

PROJECTS
"""
    blocks = SectionSegmenter.segment(text)
    types = [b["section_type"] for b in blocks]
    assert "experience" in types
    assert "projects" in types


# ---------------------------------------------------------------------------
# Provenance depth
# ---------------------------------------------------------------------------

def test_field_provenance_new_envelope_fields():
    profile = {
        "name": "Rahul Sharma",
        "contact": {"email": "rahul@example.com"},
        "skills": ["Python", "SQL"],
    }
    prov = build_field_provenance(
        profile,
        "Rahul Sharma rahul@example.com Python SQL",
        extraction_method="ocr",
        doc_confidence=0.8,
    )
    name_entry = prov["name"]
    assert name_entry["original_value"] == "Rahul Sharma"
    assert name_entry["extraction_method"] == "ocr"
    assert "bbox" in name_entry
    assert name_entry["status"] == "extracted"
    # OCR method applies a confidence penalty
    assert name_entry["confidence"] < 0.95
    # Missing field stays missing without inventing a value
    assert prov["headline"]["status"] == "missing"
    assert prov["headline"]["value"] in ("", None)


def test_field_provenance_doc_confidence_calibration():
    profile = {"name": "A B", "contact": {"email": "a@b.com"}}
    high = build_field_provenance(profile, "A B a@b.com", doc_confidence=1.0)
    low = build_field_provenance(profile, "A B a@b.com", doc_confidence=0.5)
    assert high["name"]["confidence"] >= low["name"]["confidence"]


# ---------------------------------------------------------------------------
# Knowledge graph: inferred edges + contradictions
# ---------------------------------------------------------------------------

def test_knowledge_graph_inferred_and_extracted_edges():
    profile = {
        "name": "Aditya Chandak",
        "experience": [
            {"company": "Brillio", "title": "Architect", "start_date": "2025-09", "end_date": "2026-03", "bullets": ["Led governance."]},
        ],
        "projects": [{"name": "Lakehouse Monitor", "technologies": ["Python"]}],
        "skills": ["Python"],
    }
    kg = build_resume_knowledge_graph(profile)
    kinds = {e.relation: e.relation_kind for e in kg.edges}
    assert kinds.get("HELD_POSITION") == "extracted"
    assert kinds.get("DURING_PERIOD") == "inferred"
    assert kg.contradictions == []


def test_contradiction_end_before_start():
    data = {"experience": [{"company": "X", "start_date": "2024", "end_date": "2020"}]}
    out = _detect_contradictions(data)
    assert any(c["code"] == "END_BEFORE_START" for c in out)


def test_contradiction_overlapping_employment():
    data = {"experience": [
        {"company": "X", "start_date": "2020", "end_date": "2022"},
        {"company": "X", "start_date": "2021", "end_date": "2024"},
    ]}
    out = _detect_contradictions(data)
    assert any(c["code"] == "OVERLAPPING_EMPLOYMENT" for c in out)


def test_quality_flags_graph_contradictions():
    profile = {
        "name": "A B",
        "contact": {"email": "a@b.com", "phone": "1234567890"},
        "experience": [{"company": "X", "title": "T", "start_date": "2024", "end_date": "2020", "bullets": ["b"]}],
    }
    report = evaluate_extraction_quality(profile, "A B a@b.com 1234567890", graph_contradictions=[
        {"code": "END_BEFORE_START", "severity": "high", "message": "x"},
    ])
    assert report["graph_contradictions"] == 1
    assert any(i["code"] == "GRAPH_CONTRADICTIONS" for i in report["issues"])


# ---------------------------------------------------------------------------
# Canonical schema completeness
# ---------------------------------------------------------------------------

def test_canonical_profile_has_first_class_sections():
    fields = CanonicalResumeProfile.model_fields
    for name in ("languages", "publications", "volunteer_experience", "leadership", "references", "custom_sections", "internships"):
        assert name in fields, f"missing canonical field: {name}"


def test_canonical_profile_validates_with_new_sections():
    profile = CanonicalResumeProfile.model_validate({
        "name": "Rahul Sharma",
        "languages": [{"name": "Hindi", "proficiency": "Native"}],
        "publications": [{"title": "Paper A", "venue": "ICSE"}],
        "volunteer_experience": [{"organization": "Teach for India"}],
        "leadership": [{"role": "Team Lead"}],
        "references": [{"name": "Ref A"}],
        "custom_sections": [{"title": "Open Source", "items": ["Project X"]}],
    })
    assert profile.name == "Rahul Sharma"
    assert len(profile.languages) == 1
    assert len(profile.custom_sections) == 1