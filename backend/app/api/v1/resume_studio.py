"""AI Resume Studio API — authenticated, ownership-aware endpoints for the rich studio."""
from __future__ import annotations

import os
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.models.billing import (
    METRIC_RESUME,
    METRIC_RESUME_DOWNLOAD,
    METRIC_RESUME_OPTIMIZE,
    PRODUCT_RESUME,
)
from app.models.identity import User
from app.services import quota
from app.services.resume_studio.ai_service import ai_service
from app.services.resume_studio.ai_schema import (
    GenerateSummaryRequest as StudioGenerateSummaryReq,
    ImproveBulletRequest as StudioImproveBulletReq,
    ImproveProjectRequest as StudioImproveProjectReq,
    ReviewResumeRequest as StudioReviewReq,
)
from app.services.resume_studio.ats_service import analyze_ats_compatibility
from app.services.resume_studio.document_extractor import DocumentExtractor
from app.services.resume_studio.file_utils import temporary_upload_file
from app.services.resume_studio.job_schema import (
    ATSAnalyzeRequest,
    TailorResumeRequest as StudioTailorReq,
)
from app.services.resume_studio.resume_optimizer import tailor_resume_to_job
from app.services.resume_studio.resume_parser import parse_resume_document_pipeline
from app.services.resume_studio.security import sanitize_filename, validate_uploaded_file

router = APIRouter(prefix="/resumes/studio", tags=["AI Resume Studio"])


class SmartCondenseRequest(BaseModel):
    resume_data: Dict[str, Any]
    target_pages: int = Field(default=1, ge=1, le=2)


class StudioATSRequest(BaseModel):
    resume_data: Dict[str, Any]
    job_description: Optional[str] = None


class ImproveBulletRequest(BaseModel):
    bullet: str = Field(min_length=3, max_length=2000)
    target_role: str = Field(default="", max_length=160)
    context: str = Field(default="", max_length=500)


class ImproveProjectRequest(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=3000)
    tech_stack: List[str] = Field(default_factory=list)
    target_role: str = Field(default="", max_length=160)


class GenerateSummaryRequest(BaseModel):
    personal_info: Dict[str, Any] = Field(default_factory=dict)
    target_role: str = Field(default="", max_length=160)
    experience: List[Dict[str, Any]] = Field(default_factory=list)
    skills: List[Dict[str, Any]] = Field(default_factory=list)


class ExportAuthorizeRequest(BaseModel):
    format: str = Field(default="pdf", pattern="^(pdf|docx|json|txt)$")
    resume_id: Optional[int] = Field(default=None, ge=1)
    idempotency_key: Optional[str] = Field(default=None, max_length=80)


def _studio_precheck(db: Session, user: User, metric: str) -> bool:
    """Enforce entitlement if admin unlimited, disabled, or policy/entitlement is configured."""
    ent = quota.resolve_entitlement(db, user, PRODUCT_RESUME)
    if ent.is_admin_unlimited or ent.is_free_mode:
        return True
    policy = quota.get_policy(db, PRODUCT_RESUME)
    if policy is not None or ent.allowed:
        quota.check_available(db, user, PRODUCT_RESUME, metric, 1)
        return True
    return False


def _studio_consume(
    db: Session, user: User, metric: str, operation: str, should_meter: bool
) -> Optional[dict]:
    if not should_meter:
        return None
    return quota.consume(
        db,
        user,
        PRODUCT_RESUME,
        metric,
        1,
        reference_type="resume_studio",
        meta={"operation": operation},
    )


@router.post("/export-authorize")
def export_authorize_studio(
    payload: ExportAuthorizeRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Authorize and meter a resume download/export via server-authoritative quota."""
    usage = quota.consume(
        db,
        user,
        PRODUCT_RESUME,
        METRIC_RESUME_DOWNLOAD,
        1,
        reference_type="resume_export",
        reference_id=payload.resume_id,
        meta={"format": payload.format},
        idempotency_key=payload.idempotency_key,
    )
    return {"success": True, "authorized": True, "format": payload.format, "usage": usage}


@router.post("/parse")
async def parse_resume_studio(
    file: UploadFile = File(...),
    _user: User = Depends(get_current_user),
) -> dict:
    """Validate, extract, and parse an uploaded resume (9 formats supported)."""
    content = await file.read()
    validate_uploaded_file(file, content)

    clean_name = sanitize_filename(file.filename or "resume")
    suffix = os.path.splitext(clean_name)[1].lower()

    with temporary_upload_file(content, suffix=suffix) as temp_path:
        extraction_res = DocumentExtractor.extract_document(temp_path, filename=clean_name)
        raw_text = extraction_res.get("text", "")
        warnings = extraction_res.get("warnings", [])
        layout = {
            "page_count": extraction_res.get("page_count", 1),
            "is_scanned": extraction_res.get("is_scanned", False),
            "layout": extraction_res.get("layout", "single_column"),
            "pages": extraction_res.get("pages", []),
            "links": extraction_res.get("links", []),
            "source_blocks": extraction_res.get("source_blocks", []),
            "language": extraction_res.get("language", {}),
        }

    resume_data, validation = await parse_resume_document_pipeline(raw_text, layout)
    all_warnings = warnings + validation.get("warnings", [])

    return {
        "success": True,
        "data": {
            "filename": clean_name,
            "raw_text": raw_text,
            "raw_text_length": len(raw_text),
            "layout": {
                "page_count": layout.get("page_count", 1),
                "is_scanned": layout.get("is_scanned", False),
            },
            "resume_data": resume_data.model_dump(),
            "validation": validation,
            "unmapped": validation.get("unmapped", []),
            "structured_warnings": validation.get("structuredWarnings", []),
            "confidence_score": validation.get("overallConfidence", 85),
            "warnings": all_warnings,
        },
        "message": "Resume extracted and parsed successfully." if not all_warnings else "Resume parsed with notices.",
    }


@router.post("/ats")
async def ats_analyze_studio(
    payload: StudioATSRequest,
    _user: User = Depends(get_current_user),
) -> dict:
    req = ATSAnalyzeRequest(
        resume_data=payload.resume_data,
        job_description=payload.job_description or "",
    )
    res = await analyze_ats_compatibility(req)
    return {"success": True, "data": res.model_dump()}


@router.post("/smart-condense")
async def smart_condense_studio(
    request: SmartCondenseRequest,
    _user: User = Depends(get_current_user),
) -> dict:
    data = dict(request.resume_data)
    target = request.target_pages

    if target == 1:
        summary = str(data.get("professionalSummary") or "").strip()
        if summary:
            sentences = [s.strip() for s in summary.split(".") if s.strip()]
            if len(sentences) > 2:
                data["professionalSummary"] = ". ".join(sentences[:2]) + "."

        experience = data.get("experience", [])
        if isinstance(experience, list):
            condensed_exp = []
            for job in experience:
                job_dict = dict(job)
                responsibilities = job_dict.get("responsibilities", [])
                if isinstance(responsibilities, list):
                    cleaned_b = [b.lstrip("•-*—▸ ").strip() for b in responsibilities if str(b).strip()]
                    job_dict["responsibilities"] = cleaned_b
                    job_dict["description"] = "\n".join(cleaned_b)
                condensed_exp.append(job_dict)
            data["experience"] = condensed_exp

        projects = data.get("projects", [])
        if isinstance(projects, list):
            condensed_proj = []
            for p in projects:
                p_dict = dict(p)
                desc = str(p_dict.get("description") or "").strip()
                highlights = [str(h).strip() for h in (p_dict.get("highlights") or []) if str(h).strip()]
                merged = []
                if desc:
                    merged.extend(
                        [s.strip() + ("." if not s.strip().endswith((".", "!", "?")) else "") for s in desc.split(".") if s.strip()]
                    )
                for h in highlights:
                    if not any(h.lower() == m.lower() for m in merged):
                        merged.append(h)
                concise = merged[:2]
                p_dict["highlights"] = concise
                p_dict["description"] = " ".join(concise) if concise else desc
                condensed_proj.append(p_dict)
            data["projects"] = condensed_proj

    prefs = dict(data.get("preferences") or {})
    prefs["fontScale"] = 0.90 if target == 1 else 1.0
    prefs["lineHeight"] = 1.24 if target == 1 else 1.40
    prefs["marginSize"] = "compact" if target == 1 else "normal"
    data["preferences"] = prefs

    return {
        "success": True,
        "data": data,
        "message": (
            "Resume summarized cleanly to 1 page while keeping all projects & key details."
            if target == 1
            else "Resume calibrated for 2 pages with all descriptions preserved in full."
        ),
    }


@router.post("/improve-bullet")
async def improve_bullet_studio(
    payload: ImproveBulletRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    should_meter = _studio_precheck(db, user, METRIC_RESUME_OPTIMIZE)
    res = await ai_service.improve_bullet(
        StudioImproveBulletReq(
            bullet=payload.bullet,
            target_role=payload.target_role or None,
        )
    )
    variants = [opt.text for opt in res.options] or [payload.bullet]
    usage = _studio_consume(db, user, METRIC_RESUME_OPTIMIZE, "improve_bullet", should_meter)
    return {"success": True, "data": {"variants": variants}, "usage": usage}


@router.post("/improve-project")
async def improve_project_studio(
    payload: ImproveProjectRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    should_meter = _studio_precheck(db, user, METRIC_RESUME_OPTIMIZE)
    res = await ai_service.improve_project(
        StudioImproveProjectReq(
            name=payload.name,
            description=payload.description,
            technologies=payload.tech_stack,
            target_role=payload.target_role or None,
        )
    )
    usage = _studio_consume(db, user, METRIC_RESUME_OPTIMIZE, "improve_project", should_meter)
    return {
        "success": True,
        "data": {
            "description": res.improved_description,
            "bullet_points": res.bullet_points,
        },
        "usage": usage,
    }


class ReviewRequest(BaseModel):
    resume_data: Dict[str, Any]


class TailorRequest(BaseModel):
    resume_data: Dict[str, Any]
    job_description: str = Field(min_length=10, max_length=15000)


@router.post("/review")
async def review_resume_studio(
    payload: ReviewRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    should_meter = _studio_precheck(db, user, METRIC_RESUME_OPTIMIZE)
    res = await ai_service.review_resume(StudioReviewReq(resume_data=payload.resume_data))
    usage = _studio_consume(db, user, METRIC_RESUME_OPTIMIZE, "review", should_meter)
    return {"success": True, "data": res.model_dump(), "usage": usage}


@router.post("/tailor")
async def tailor_resume_studio(
    payload: TailorRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    should_meter = _studio_precheck(db, user, METRIC_RESUME)
    res = await tailor_resume_to_job(
        StudioTailorReq(
            resume_data=payload.resume_data,
            job_description=payload.job_description,
        )
    )
    usage = _studio_consume(db, user, METRIC_RESUME, "tailor", should_meter)
    return {"success": True, "data": res.model_dump(), "usage": usage}


@router.post("/generate-summary")
async def generate_summary_studio(
    payload: GenerateSummaryRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    should_meter = _studio_precheck(db, user, METRIC_RESUME_OPTIMIZE)
    key_skills: List[str] = []
    for cat in payload.skills:
        if isinstance(cat, dict):
            key_skills.extend(str(s) for s in (cat.get("items") or []) if str(s).strip())
    role = payload.target_role or str(payload.personal_info.get("professionalTitle") or "Software Engineer")
    res = await ai_service.generate_summary(
        StudioGenerateSummaryReq(
            role=role,
            target_role=payload.target_role or role,
            key_skills=key_skills[:12],
        )
    )
    summary = res.selected_summary or (res.summaries[0] if res.summaries else "")
    usage = _studio_consume(db, user, METRIC_RESUME_OPTIMIZE, "generate_summary", should_meter)
    return {"success": True, "data": {"summary": summary}, "usage": usage}
