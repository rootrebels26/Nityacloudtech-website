"""AI Resume Studio API — authenticated, ownership-aware endpoints for the rich studio."""
from __future__ import annotations

import os
import uuid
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
    mode: Optional[str] = Field(default=None, pattern="^(auto|1_page|2_pages)$")


class SuggestRolesRequest(BaseModel):
    resume_data: Dict[str, Any]
    top_k: int = Field(default=5, ge=1, le=10)


class StudioATSRequest(BaseModel):
    resume_data: Dict[str, Any]
    target_role: str = Field(default="", max_length=160)
    target_company: str = Field(default="", max_length=160)
    job_description: Optional[str] = Field(default=None, max_length=15000)


class ImproveBulletRequest(BaseModel):
    bullet: str = Field(min_length=3, max_length=2000)
    target_role: str = Field(default="", max_length=160)
    target_company: str = Field(default="", max_length=160)
    job_description: str = Field(default="", max_length=4000)
    context: str = Field(default="", max_length=500)


class ImproveProjectRequest(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=3000)
    tech_stack: List[str] = Field(default_factory=list)
    target_role: str = Field(default="", max_length=160)
    target_company: str = Field(default="", max_length=160)
    job_description: str = Field(default="", max_length=4000)


class GenerateSummaryRequest(BaseModel):
    personal_info: Dict[str, Any] = Field(default_factory=dict)
    target_role: str = Field(default="", max_length=160)
    target_company: str = Field(default="", max_length=160)
    experience: List[Dict[str, Any]] = Field(default_factory=list)
    projects: List[Dict[str, Any]] = Field(default_factory=list)
    skills: List[Dict[str, Any]] = Field(default_factory=list)
    education: List[Dict[str, Any]] = Field(default_factory=list)
    certifications: List[Dict[str, Any]] = Field(default_factory=list)
    job_description: str = Field(default="", max_length=4000)
    length: str = Field(default="standard", pattern="^(short|standard|detailed)$")


class ExportAuthorizeRequest(BaseModel):
    format: str = Field(default="pdf", pattern="^(pdf|docx|json|txt)$")
    resume_id: Optional[int] = Field(default=None, ge=1)
    idempotency_key: Optional[str] = Field(default=None, max_length=80)


def _studio_reserve(
    db: Session,
    user: User,
    metric: str,
    operation: str,
    *,
    idempotency_key: Optional[str] = None,
) -> str:
    """Atomically reserve 1 unit of resume quota before running extraction or AI."""
    key = (idempotency_key or f"studio:{user.id}:{operation}:{uuid.uuid4().hex}")[:80]
    quota.reserve_usage(
        db,
        user,
        PRODUCT_RESUME,
        metric,
        quantity=1,
        idempotency_key=key,
        reference_type="resume_studio",
    )
    return key


def _studio_finalize(db: Session, user: User, key: str, operation: str) -> dict:
    return quota.finalize_reservation(db, user, key, meta={"operation": operation})


def _studio_release(db: Session, user: User, key: str) -> None:
    quota.release_reservation(db, user, key)


@router.post("/export-authorize")
def export_authorize_studio(
    payload: ExportAuthorizeRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Authorize and meter a resume download/export via server-authoritative unified Credits."""
    usage = quota.consume(
        db,
        user,
        PRODUCT_RESUME,
        METRIC_RESUME,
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
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Validate, reserve quota, extract, and parse an uploaded resume through the shared unified engine (9 formats)."""
    from app.services.resume.unified_extractor import extract_unified_resume_async

    res_key = _studio_reserve(db, user, METRIC_RESUME_OPTIMIZE, "parse")
    try:
        content = await file.read()
        validate_uploaded_file(file, content)

        clean_name = sanitize_filename(file.filename or "resume")
        unified = await extract_unified_resume_async(clean_name, content)
    except Exception:
        _studio_release(db, user, res_key)
        raise

    if unified.get("extraction_status") in ("unsupported", "failed") or not str(unified.get("raw_text") or "").strip():
        _studio_release(db, user, res_key)
    else:
        usage = _studio_finalize(db, user, res_key, "parse")
        # Attach usage below after building response payload
        unified["_usage"] = usage

    raw_text = str(unified.get("raw_text") or "")
    profile = dict(unified.get("profile") or {})
    studio_data = dict(unified.get("studio_data") or {})
    validation = dict(unified.get("validation") or {})
    all_warnings = list(unified.get("warnings") or [])

    # Sync canonical unified profile improvements back into studio_data so the UI always
    # receives the single highest-accuracy result (header_name_hint, link recovery, OCR, Vision).
    pinfo = dict(studio_data.get("personalInfo") or {})
    contact = profile.get("contact") or {}
    if profile.get("name"):
        pinfo["fullName"] = profile["name"]
    if profile.get("headline") and not pinfo.get("professionalTitle"):
        pinfo["professionalTitle"] = profile["headline"]
    for src_key, dst_key in (
        ("email", "email"),
        ("phone", "phone"),
        ("location", "location"),
        ("linkedin", "linkedin"),
        ("github", "github"),
        ("website", "website"),
    ):
        if contact.get(src_key) and not pinfo.get(dst_key):
            pinfo[dst_key] = contact[src_key]
    studio_data["personalInfo"] = pinfo

    if profile.get("summary") and not studio_data.get("professionalSummary"):
        studio_data["professionalSummary"] = profile["summary"]
    if not (studio_data.get("experience") or []) and (profile.get("experience") or []):
        studio_data["experience"] = [
            {
                "id": f"exp_{i + 1}",
                "position": e.get("title") or "",
                "company": e.get("company") or "",
                "location": e.get("location") or "",
                "startDate": e.get("start_date") or "",
                "endDate": e.get("end_date") or "",
                "responsibilities": list(e.get("bullets") or []),
            }
            for i, e in enumerate(profile.get("experience") or [])
        ]
    if not (studio_data.get("education") or []) and (profile.get("education") or []):
        studio_data["education"] = [
            {
                "id": f"edu_{i + 1}",
                "institution": ed.get("institution") or "",
                "degree": ed.get("degree") or "",
                "fieldOfStudy": ed.get("field_of_study") or "",
                "endDate": ed.get("year") or "",
                "cgpa": ed.get("gpa") or "",
            }
            for i, ed in enumerate(profile.get("education") or [])
        ]

    # Ensure every skill group carries BOTH category and categoryName for editor/preview parity
    norm_skills = []
    for i, sg in enumerate(studio_data.get("skills") or []):
        if isinstance(sg, dict):
            cat_label = sg.get("categoryName") or sg.get("category") or sg.get("name") or "Technical Skills"
            norm_skills.append({
                **sg,
                "id": sg.get("id") or f"sk_{i + 1}",
                "category": cat_label,
                "categoryName": cat_label,
            })
    if norm_skills:
        studio_data["skills"] = norm_skills

    # Ensure every project carries id, name, description, highlights, and techStack cleanly
    norm_projects = []
    for i, pr in enumerate(studio_data.get("projects") or []):
        if isinstance(pr, dict):
            techs = pr.get("techStack") or pr.get("technologies") or []
            norm_projects.append({
                **pr,
                "id": pr.get("id") or f"proj_{i + 1}",
                "name": pr.get("name") or pr.get("title") or "",
                "githubUrl": pr.get("githubUrl") or pr.get("github_url") or "",
                "liveUrl": pr.get("liveUrl") or pr.get("demo_url") or "",
                "techStack": list(techs) if isinstance(techs, list) else [],
                "technologies": list(techs) if isinstance(techs, list) else [],
                "highlights": list(pr.get("highlights") or pr.get("bullets") or []),
            })
    studio_data["projects"] = norm_projects

    return {
        "success": True,
        "data": {
            "filename": clean_name,
            "raw_text": raw_text,
            "raw_text_length": len(raw_text),
            "layout": {
                "page_count": int(unified.get("pages") or 1),
                "is_scanned": bool(unified.get("ocr_used")),
                "layout_type": profile.get("layout_type") or "single_column",
            },
            "resume_data": studio_data,
            "profile": profile,
            "validation": validation,
            "unmapped": validation.get("unmapped", []),
            "structured_warnings": validation.get("structuredWarnings", []),
            "confidence_score": validation.get("overallConfidence", 85),
            "ocr_used": bool(unified.get("ocr_used")),
            "extraction_status": unified.get("extraction_status", "complete"),
            "page_provenance": unified.get("page_provenance", []),
            "vision_metrics": unified.get("vision_metrics", {}),
            "warnings": all_warnings,
        },
        "usage": unified.get("_usage"),
        "message": "Resume extracted and parsed successfully." if not all_warnings else "Resume parsed with notices.",
    }


@router.post("/ats")
async def ats_analyze_studio(
    payload: StudioATSRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    quota.check_available(db, user, PRODUCT_RESUME, METRIC_RESUME_OPTIMIZE, 1)
    req = ATSAnalyzeRequest(
        resume_data=payload.resume_data,
        target_role=payload.target_role or "",
        target_company=payload.target_company or "",
        job_description=payload.job_description or "",
    )
    res = await analyze_ats_compatibility(req)
    return {"success": True, "data": res.model_dump()}


@router.post("/smart-condense")
async def smart_condense_studio(
    request: SmartCondenseRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    from app.services.resume_studio.intelligence_service import apply_intelligent_page_fit

    quota.check_available(db, user, PRODUCT_RESUME, METRIC_RESUME_OPTIMIZE, 1)
    mode = request.mode or ("1_page" if request.target_pages == 1 else "2_pages")
    fitted = apply_intelligent_page_fit(request.resume_data, mode=mode)
    return {
        "success": True,
        "data": fitted["data"],
        "layout_analysis": fitted["layout_analysis"],
        "message": fitted["message"],
    }


@router.post("/suggest-roles")
async def suggest_roles_studio(
    payload: SuggestRolesRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    from app.services.resume_studio.intelligence_service import suggest_target_roles

    quota.check_available(db, user, PRODUCT_RESUME, METRIC_RESUME_OPTIMIZE, 1)
    roles = suggest_target_roles(payload.resume_data, top_k=payload.top_k)
    return {"success": True, "data": {"roles": roles}}


@router.post("/improve-bullet")
async def improve_bullet_studio(
    payload: ImproveBulletRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    res_key = _studio_reserve(db, user, METRIC_RESUME_OPTIMIZE, "improve_bullet")
    try:
        res = await ai_service.improve_bullet(
            StudioImproveBulletReq(
                bullet=payload.bullet,
                target_role=payload.target_role or None,
                target_company=payload.target_company or None,
                job_description=payload.job_description or None,
            )
        )
    except Exception:
        _studio_release(db, user, res_key)
        raise
    variants = [opt.text for opt in res.options] or [payload.bullet]
    usage = _studio_finalize(db, user, res_key, "improve_bullet")
    return {"success": True, "data": {"variants": variants}, "usage": usage}


@router.post("/improve-project")
async def improve_project_studio(
    payload: ImproveProjectRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    res_key = _studio_reserve(db, user, METRIC_RESUME_OPTIMIZE, "improve_project")
    try:
        res = await ai_service.improve_project(
            StudioImproveProjectReq(
                name=payload.name,
                description=payload.description,
                technologies=payload.tech_stack,
                target_role=payload.target_role or None,
                target_company=payload.target_company or None,
                job_description=payload.job_description or None,
            )
        )
    except Exception:
        _studio_release(db, user, res_key)
        raise
    usage = _studio_finalize(db, user, res_key, "improve_project")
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
    target_role: str = Field(default="", max_length=160)
    target_company: str = Field(default="", max_length=160)
    job_description: str = Field(min_length=10, max_length=15000)


@router.post("/review")
async def review_resume_studio(
    payload: ReviewRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    res_key = _studio_reserve(db, user, METRIC_RESUME_OPTIMIZE, "review")
    try:
        res = await ai_service.review_resume(StudioReviewReq(resume_data=payload.resume_data))
    except Exception:
        _studio_release(db, user, res_key)
        raise
    usage = _studio_finalize(db, user, res_key, "review")
    return {"success": True, "data": res.model_dump(), "usage": usage}


@router.post("/tailor")
async def tailor_resume_studio(
    payload: TailorRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    res_key = _studio_reserve(db, user, METRIC_RESUME, "tailor")
    try:
        res = await tailor_resume_to_job(
            StudioTailorReq(
                resume_data=payload.resume_data,
                job_description=payload.job_description,
                job_title=payload.target_role or None,
                target_role=payload.target_role or None,
                target_company=payload.target_company or None,
            )
        )
    except Exception:
        _studio_release(db, user, res_key)
        raise
    usage = _studio_finalize(db, user, res_key, "tailor")
    return {"success": True, "data": res.model_dump(), "usage": usage}


@router.post("/generate-summary")
async def generate_summary_studio(
    payload: GenerateSummaryRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    from app.services.resume_studio.intelligence_service import generate_grounded_summary

    res_key = _studio_reserve(db, user, METRIC_RESUME_OPTIMIZE, "generate_summary")
    try:
        out = generate_grounded_summary(
            personal_info=payload.personal_info,
            target_role=payload.target_role,
            experience=payload.experience,
            projects=payload.projects,
            skills=payload.skills,
            education=payload.education,
            certifications=payload.certifications,
            job_description=payload.job_description,
            target_company=payload.target_company,
            length=payload.length,
        )
    except Exception:
        _studio_release(db, user, res_key)
        raise
    usage = _studio_finalize(db, user, res_key, "generate_summary")
    return {"success": True, "data": {"summary": out["summary"], "length": out["length"], "mode": out["mode"]}, "usage": usage}
