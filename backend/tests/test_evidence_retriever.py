"""Tests for zero-dependency BM25 evidence retrieval and Interview Coach long-resume grounding."""
from __future__ import annotations

from app.services.ai.interview_personalization import resume_context_block
from app.services.resume.evidence_retriever import build_evidence_units, retrieve_resume_evidence

LONG_9_JOB_RESUME = {
    "name": "Aditya Chandak",
    "target_role": "Data Solution Architect",
    "skills": ["Microsoft Fabric", "Azure Databricks", "ADF", "Power BI", "Python", "PySpark", "SQL", "SSIS", "SSAS", "SSRS"],
    "experience": [
        {"title": "Data Solution Architect", "company": "Brillio", "start_date": "2025-09", "end_date": "2026-03", "bullets": ["Implemented Unity Catalog data governance on Microsoft Fabric."]},
        {"title": "Data Solution Architect", "company": "Mastek International", "start_date": "2025-02", "end_date": "2025-09", "bullets": ["Built Dataflows Gen2 and Fabric Notebooks."]},
        {"title": "Data Architect", "company": "Harman Connected", "start_date": "2024-02", "end_date": "2024-11", "bullets": ["Documented HLD, LLD, DACI matrix in Confluence."]},
        {"title": "Azure Data Architect", "company": "Orcapod (HPE Client)", "start_date": "2022-03", "end_date": "2023-01", "bullets": ["Built Databricks pipelines on ADLS."]},
        {"title": "Azure Data Architect", "company": "R System International", "start_date": "2021-05", "end_date": "2022-02", "bullets": ["Designed Lakehouse architectures with ADLS Gen2."]},
        {"title": "Technical Lead", "company": "Nagarro", "start_date": "2019-06", "end_date": "2020-11", "bullets": ["Delivered MSBI and Power BI DWH solutions."]},
        {"title": "Technical Lead", "company": "Airo Digital Labs", "start_date": "2018-11", "end_date": "2019-05", "bullets": ["Created Azure Analysis Services instances."]},
        {"title": "Senior Software Engineer", "company": "Sterling Talent Solution", "start_date": "2017-09", "end_date": "2018-06", "bullets": ["Built SSAS, SSIS, and SSRS reports for chemical and airline clients."]},
        {"title": "IT Analyst", "company": "Mastek Private ltd", "start_date": "2014-06", "end_date": "2017-09", "bullets": ["Maintained SQL queries for BI reporting."]},
    ],
    "education": [
        {"degree": "Bachelor of Engineering (Information and Technology)", "institution": "RGPV, Bhopal", "year": "2010"}
    ],
}


def test_build_evidence_units_preserves_all_sections_and_pages():
    units = build_evidence_units(LONG_9_JOB_RESUME)
    sections = {u["section"] for u in units}
    assert {"skills", "experience", "education"}.issubset(sections)
    assert len([u for u in units if u["section"] == "experience"]) == 9


def test_bm25_retrieves_late_job_invisible_to_truncated_context():
    # Without focus_query, job #8 (Sterling Talent Solution) is truncated out by experience[:3]
    truncated = resume_context_block(LONG_9_JOB_RESUME)
    assert "Sterling Talent Solution" not in truncated
    assert "RGPV" not in truncated

    # With focus_query, BM25 surfaces exact late-resume evidence with section & page provenance
    hits = retrieve_resume_evidence(LONG_9_JOB_RESUME, "SSIS SSRS airline clients", top_k=2)
    assert hits
    assert "Sterling Talent Solution" in hits[0]["text"]
    assert hits[0]["section"] == "experience"

    grounded = resume_context_block(LONG_9_JOB_RESUME, focus_query="SSIS SSRS airline clients")
    assert "Sterling Talent Solution" in grounded
    assert "[experience p." in grounded


def test_bm25_retrieves_education_for_degree_question():
    hits = retrieve_resume_evidence(LONG_9_JOB_RESUME, "university degree RGPV Bhopal 2010", top_k=2)
    assert hits
    assert hits[0]["section"] == "education"
    assert "RGPV" in hits[0]["text"]


def test_empty_query_returns_empty_safely():
    assert retrieve_resume_evidence(LONG_9_JOB_RESUME, "") == []
    assert retrieve_resume_evidence({}, "python") == []
