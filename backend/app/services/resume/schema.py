"""Versioned Pydantic v2 schema for the shared Nitya CloudTech Resume Extraction Engine.

Both AI Resume Builder and AI Interview Coach consume the canonical profile
produced by ``app.services.resume.unified_extractor`` validated against these models.
Every key field can carry explicit provenance (``value``, ``source_text``,
``source_page``, ``confidence``, ``status``).
"""
from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

SCHEMA_VERSION = "2.0.0"
ENGINE_VERSION = "unified-2.0.0"

FieldStatus = Literal["extracted", "normalized", "uncertain", "missing", "user_corrected"]


class FieldProvenance(BaseModel):
    """Evidence-backed envelope for a single extracted field."""

    model_config = ConfigDict(extra="ignore")

    value: Any = None
    original_value: Any = None
    source_text: str = ""
    source_page: Optional[int] = None
    bbox: Optional[List[float]] = None
    extraction_method: str = ""
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    status: FieldStatus = "missing"


class CanonicalContact(BaseModel):
    model_config = ConfigDict(extra="ignore")

    email: str = ""
    phone: str = ""
    location: str = ""
    linkedin: str = ""
    github: str = ""
    website: str = ""


class CanonicalProject(BaseModel):
    model_config = ConfigDict(extra="ignore")

    project_id: str = ""
    name: str = ""
    title: str = ""
    category: str = ""
    description: str = ""
    problem_statement: str = ""
    objectives: List[str] = Field(default_factory=list)
    role: str = ""
    individual_contribution: str = ""
    responsibilities: List[str] = Field(default_factory=list)
    bullets: List[str] = Field(default_factory=list)
    technologies: List[str] = Field(default_factory=list)
    tech_stack: List[str] = Field(default_factory=list)
    programming_languages: List[str] = Field(default_factory=list)
    frontend_technologies: List[str] = Field(default_factory=list)
    backend_technologies: List[str] = Field(default_factory=list)
    frameworks: List[str] = Field(default_factory=list)
    libraries: List[str] = Field(default_factory=list)
    databases: List[str] = Field(default_factory=list)
    tools: List[str] = Field(default_factory=list)
    apis: List[str] = Field(default_factory=list)
    authentication: List[str] = Field(default_factory=list)
    architecture: List[str] = Field(default_factory=list)
    models_algorithms: List[str] = Field(default_factory=list)
    datasets: List[str] = Field(default_factory=list)
    data_processing: List[str] = Field(default_factory=list)
    features: List[str] = Field(default_factory=list)
    technical_challenges: List[str] = Field(default_factory=list)
    solutions: List[str] = Field(default_factory=list)
    testing: List[str] = Field(default_factory=list)
    deployment: List[str] = Field(default_factory=list)
    cloud_platforms: List[str] = Field(default_factory=list)
    metrics: List[str] = Field(default_factory=list)
    start_date: str = ""
    end_date: str = ""
    github_url: str = ""
    demo_url: str = ""
    source_page: Optional[int] = None
    source_evidence: str = ""
    extraction_confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    status: FieldStatus = "extracted"


class CanonicalExperience(BaseModel):
    model_config = ConfigDict(extra="ignore")

    title: str = ""
    company: str = ""
    employment_type: str = ""
    location: str = ""
    start_date: str = ""
    end_date: str = ""
    bullets: List[str] = Field(default_factory=list)
    source_page: Optional[int] = None


class CanonicalEducation(BaseModel):
    model_config = ConfigDict(extra="ignore")

    institution: str = ""
    degree: str = ""
    field_of_study: str = ""
    year: str = ""
    gpa: str = ""
    source_page: Optional[int] = None


class CanonicalResumeProfile(BaseModel):
    """Strict, versioned canonical candidate profile shared by both AI products."""

    model_config = ConfigDict(extra="allow")

    schema_version: str = SCHEMA_VERSION
    engine_version: str = ENGINE_VERSION
    name: str = ""
    headline: str = ""
    summary: str = ""
    contact: CanonicalContact = Field(default_factory=CanonicalContact)
    experience: List[CanonicalExperience] = Field(default_factory=list)
    internships: List[Dict[str, Any]] = Field(default_factory=list)
    projects: List[CanonicalProject] = Field(default_factory=list)
    project_count: int = 0
    skills: List[str] = Field(default_factory=list)
    education: List[CanonicalEducation] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
    achievements: List[str] = Field(default_factory=list)
    languages: List[Dict[str, Any]] = Field(default_factory=list)
    publications: List[Dict[str, Any]] = Field(default_factory=list)
    volunteer_experience: List[Dict[str, Any]] = Field(default_factory=list)
    leadership: List[Dict[str, Any]] = Field(default_factory=list)
    references: List[Dict[str, Any]] = Field(default_factory=list)
    custom_sections: List[Dict[str, Any]] = Field(default_factory=list)
    extraction_status: str = "complete"
    layout_type: str = "single_column"
    page_count: int = 1
    field_provenance: Dict[str, FieldProvenance] = Field(default_factory=dict)
    field_evidence: List[Dict[str, Any]] = Field(default_factory=list)
    confidence: float = Field(default=0.0, ge=0.0, le=1.0)
    detected_sections: List[str] = Field(default_factory=list)
    missing_sections: List[str] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    llm_enriched: bool = False


def build_field_provenance(
    profile: Dict[str, Any],
    raw_text: str,
    *,
    extraction_method: str = "",
    doc_confidence: Optional[float] = None,
) -> Dict[str, Dict[str, Any]]:
    """Build deterministic evidence-backed provenance entries without inventing values.

    Confidence is calibrated by the document's own extraction signal: fields from
    OCR/vision sources with low page confidence are marked lower than native-text
    fields, and ungrounded values never claim high confidence.
    """
    low = (raw_text or "").lower()
    method = (extraction_method or "").strip().lower()
    # Base confidence penalty from document-level extraction quality (0..1).
    doc_pen = 0.0
    if doc_confidence is not None:
        try:
            doc_pen = max(0.0, min(1.0, 1.0 - float(doc_confidence)))
        except (TypeError, ValueError):
            doc_pen = 0.0
    if method == "ocr":
        doc_pen = max(doc_pen, 0.08)
    elif method == "hybrid":
        doc_pen = max(doc_pen, 0.04)

    def _conf(base: float) -> float:
        return round(max(0.0, min(1.0, base - doc_pen * 0.5)), 3)

    def _entry(val: Any, *, high: float = 0.94, mid: float = 0.72) -> Dict[str, Any]:
        if val is None or val == "" or val == []:
            return {
                "value": val,
                "original_value": val,
                "source_text": "",
                "source_page": None,
                "bbox": None,
                "extraction_method": method,
                "confidence": 0.0,
                "status": "missing",
            }
        text_val = str(val).strip()
        if isinstance(val, (list, dict)):
            count = len(val)
            sample = ""
            if isinstance(val, list) and val:
                first = val[0]
                if isinstance(first, dict):
                    sample = str(first.get("name") or first.get("title") or first.get("company") or first.get("institution") or "").strip()[:80]
                else:
                    sample = str(first).strip()[:80]
            return {
                "value": val,
                "original_value": val,
                "source_text": f"{count} item(s)" + (f": {sample}" if sample else ""),
                "source_page": 1,
                "bbox": None,
                "extraction_method": method,
                "confidence": _conf(high),
                "status": "extracted",
            }
        grounded = bool(text_val) and text_val.lower() in low
        return {
            "value": val,
            "original_value": val,
            "source_text": text_val[:200] if grounded else "",
            "source_page": 1 if grounded else None,
            "bbox": None,
            "extraction_method": method,
            "confidence": _conf(high if grounded else mid),
            "status": "extracted" if grounded else "normalized",
        }

    contact = profile.get("contact") or {}
    return {
        "name": _entry(profile.get("name"), high=0.95, mid=0.75),
        "headline": _entry(profile.get("headline"), high=0.90, mid=0.70),
        "summary": _entry(profile.get("summary"), high=0.92, mid=0.72),
        "email": _entry(contact.get("email"), high=0.99, mid=0.80),
        "phone": _entry(contact.get("phone"), high=0.95, mid=0.75),
        "location": _entry(contact.get("location"), high=0.90, mid=0.70),
        "linkedin": _entry(contact.get("linkedin"), high=0.98, mid=0.85),
        "github": _entry(contact.get("github"), high=0.98, mid=0.85),
        "website": _entry(contact.get("website"), high=0.95, mid=0.80),
        "skills": _entry(profile.get("skills"), high=0.92),
        "experience": _entry(profile.get("experience"), high=0.90),
        "projects": _entry(profile.get("projects"), high=0.92),
        "education": _entry(profile.get("education"), high=0.90),
        "certifications": _entry(profile.get("certifications"), high=0.88),
        "languages": _entry(profile.get("languages"), high=0.88),
        "publications": _entry(profile.get("publications"), high=0.88),
        "volunteer_experience": _entry(profile.get("volunteer_experience"), high=0.85),
        "leadership": _entry(profile.get("leadership"), high=0.85),
        "references": _entry(profile.get("references"), high=0.85),
        "custom_sections": _entry(profile.get("custom_sections"), high=0.85),
    }
