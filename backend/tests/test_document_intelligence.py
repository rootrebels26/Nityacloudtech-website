"""Tests for Document IR, Resume Knowledge Graph, and Extraction Quality evaluation."""
from __future__ import annotations

from app.services.resume.document_ir import build_document_ir
from app.services.resume.extraction_quality import evaluate_extraction_quality
from app.services.resume.knowledge_graph import build_resume_knowledge_graph

SAMPLE_PROFILE = {
    "name": "Aditya Chandak",
    "headline": "Azure Data Engineer | Data Solution Architect",
    "contact": {"email": "aditya@example.org", "phone": "+91 8879994576", "location": "Bangalore, India"},
    "skills": ["Microsoft Fabric", "Azure Databricks", "Python", "SQL"],
    "experience": [
        {
            "company": "Brillio",
            "title": "Data Solution Architect",
            "start_date": "2025-09",
            "end_date": "2026-03",
            "bullets": ["Implemented Unity Catalog data governance."],
        },
        {
            "company": "Brillio",
            "title": "Principal Data Architect",
            "start_date": "2026-04",
            "end_date": "Present",
            "bullets": ["Led Fabric medallion architecture."],
        },
    ],
    "projects": [
        {"name": "Lakehouse Monitor", "technologies": ["Python", "SQL"], "description": "Drift detector"},
    ],
    "education": [
        {"institution": "RGPV, Bhopal", "degree": "B.E. IT", "year": "2010"},
    ],
    "certifications": ["Azure Data Engineer Associate"],
}


def test_document_ir_preserves_pages_regions_and_blocks():
    ir = build_document_ir(
        "sample.pdf",
        "pdf",
        "Aditya Chandak\n- Built Fabric pipelines",
        ext_meta={
            "page_count": 2,
            "layout": "two_column",
            "source_blocks": [{"block_id": "b1", "page": 1, "bbox": [10, 20, 300, 50], "text": "Aditya Chandak"}],
        },
        page_provenance=[
            {"page": 1, "method": "native", "confidence": 1.0},
            {"page": 2, "method": "ocr", "confidence": 0.91},
        ],
    )
    assert ir.page_count == 2
    assert ir.pages[0].extraction_method == "native"
    assert ir.pages[1].extraction_method == "ocr"
    assert ir.pages[0].regions[0].blocks[0].bbox.x1 == 300.0
    assert ir.sections[0].blocks[1].kind == "bullet"


def test_knowledge_graph_models_multiple_positions_per_employer():
    kg = build_resume_knowledge_graph(SAMPLE_PROFILE)
    employers = [n for n in kg.nodes if n.type == "Employer"]
    positions = [n for n in kg.nodes if n.type == "Position"]
    # Two promotions at the SAME employer -> 1 Employer node, 2 Position nodes
    assert len(employers) == 1
    assert employers[0].label == "Brillio"
    assert len(positions) == 2
    assert any(e.relation == "PERFORMED" for e in kg.edges)
    assert any(e.relation == "USED_SKILL" for e in kg.edges)
    assert any(e.relation == "STUDIED_AT" for e in kg.edges)


def test_quality_evaluator_flags_ungrounded_employer_and_duplicates():
    raw = "Aditya Chandak aditya@example.org Brillio Data Solution Architect"
    ok = evaluate_extraction_quality(SAMPLE_PROFILE, raw)
    assert ok["quality_status"] == "VERIFIED"

    bad_profile = {
        **SAMPLE_PROFILE,
        "experience": [{"company": "FakeNonExistentCorp", "title": "CEO"}],
        "projects": [{"name": "Dup"}, {"name": "dup"}],
    }
    bad = evaluate_extraction_quality(bad_profile, raw)
    assert bad["quality_status"] == "UNRESOLVED"
    assert bad["ungrounded_employers"] == 1
    assert bad["duplicate_projects"] == 1
