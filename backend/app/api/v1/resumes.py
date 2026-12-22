"""AI Resume Builder API — ownership-scoped, quota-metered."""
from __future__ import annotations

import re
import time
import uuid
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from fastapi.responses import FileResponse, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.errors import Forbidden, NotFound, ProviderUnavailable, ValidationError
from app.models.ai import RESUME_COMPLETED, RESUME_DRAFT, ResumeDocument
from app.models.billing import (
    METRIC_RESUME,
    METRIC_RESUME_DOWNLOAD,
    METRIC_RESUME_OPTIMIZE,
    PRODUCT_RESUME,
)
from app.models.identity import SystemSetting, User
from app.services import quota
from app.services.ai import AIProviderError
from app.services.ai import resume_service
from app.services.ai.telemetry import record_ai_usage
from app.services.resume.export import build_resume_docx, build_resume_pdf
from app.services.resume.extract import detect_kind as detect_resume_kind
from app.services.resume.extract import extract as extract_resume_text
from app.services.resume.parse import local_ats_score, parse_resume_smart

router = APIRouter(prefix="/resumes", tags=["AI Resume Builder"])


class ResumeCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    template_id: Optional[str] = Field(default=None, max_length=80)
    target_role: Optional[str] = Field(default=None, max_length=160)
    data: dict = Field(default_factory=dict)


class ResumeUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    template_id: Optional[str] = Field(default=None, max_length=80)
    target_role: Optional[str] = Field(default=None, max_length=160)
    data: Optional[dict] = None


class OptimizeRequest(BaseModel):
    mode: str = Field(default="summary", pattern="^(summary|bullets)$")
    bullets: Optional[List[str]] = None


def _to_dict(doc: ResumeDocument) -> dict:
    return {
        "id": doc.id,
        "title": doc.title,
        "template_id": doc.template_id,
        "target_role": doc.target_role,
        "data": doc.data_json or {},
        "ats_score": doc.ats_score,
        "jd_match_score": doc.jd_match_score,
        "status": doc.status,
        "generated_count": doc.generated_count,
        "created_at": doc.created_at.isoformat() + "Z",
        "updated_at": doc.updated_at.isoformat() + "Z",
    }


def _owned(db: Session, user: User, resume_id: int) -> ResumeDocument:
    doc = db.execute(
        select(ResumeDocument).where(
            ResumeDocument.id == resume_id, ResumeDocument.user_id == user.id
        )
    ).scalar_one_or_none()
    if doc is None:
        # Identical response for "missing" and "belongs to someone else".
        raise NotFound("Resume not found.")
    return doc


@router.get("")
def list_resumes(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    rows = db.execute(
        select(ResumeDocument)
        .where(ResumeDocument.user_id == user.id)
        .order_by(ResumeDocument.updated_at.desc())
    ).scalars().all()
    return {"items": [_to_dict(doc) for doc in rows], "count": len(rows)}


@router.post("", status_code=201)
def create_resume(
    payload: ResumeCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    doc = ResumeDocument(
        user_id=user.id,
        title=payload.title.strip(),
        template_id=payload.template_id,
        target_role=payload.target_role,
        data_json=payload.data,
        status=RESUME_DRAFT,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return _to_dict(doc)


RESUME_EXTENSIONS = {".pdf", ".docx"}


def _resume_upload_root() -> Path:
    root = (Path(settings.UPLOAD_DIR).resolve() / "resumes")
    root.mkdir(parents=True, exist_ok=True)
    return root


@router.post("/import", status_code=201)
def import_resume(
    title: Optional[str] = Form(default=None, max_length=160),
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Upload a PDF/DOCX resume and return the extracted, structured result.

    Uses the shared universal extractor while preserving the strict PDF/DOCX
    import contract (use POST /resumes/studio/parse for all 9 formats).
    """
    from app.services.resume.unified_extractor import _detect_universal_kind, extract_unified_resume

    _ensure_resume_enabled(db, user)
    res_key = f"import:{user.id}:{uuid.uuid4().hex}"
    quota.reserve_usage(
        db,
        user,
        PRODUCT_RESUME,
        METRIC_RESUME,
        quantity=1,
        idempotency_key=res_key,
        reference_type="resume_import",
    )

    try:
        limit = settings.MAX_UPLOAD_MB * 1024 * 1024
        filename = (file.filename or "resume").strip()
        suffix = Path(filename).suffix.lower()
        if suffix not in RESUME_EXTENSIONS:
            raise ValidationError(
                "Only PDF and DOCX resumes are supported.",
                details={"allowed": sorted(RESUME_EXTENSIONS)},
            )

        content = file.file.read(limit + 1)
        if not content:
            raise ValidationError("The uploaded file is empty.")
        if len(content) > limit:
            raise ValidationError(
                f"File exceeds the {settings.MAX_UPLOAD_MB} MB limit.",
                details={"max_mb": settings.MAX_UPLOAD_MB},
            )

        kind = _detect_universal_kind(filename, content)
        if kind not in ("pdf", "docx"):
            raise ValidationError(
                "The file content does not match a PDF or DOCX resume.",
                details={"filename": filename, "detected": kind},
            )

        unified = extract_unified_resume(filename, content)
        if unified["extraction_status"] in ("unsupported", "failed") or not unified.get("raw_text", "").strip():
            raise ValidationError(
                "No text could be read from this file. If it is a scanned PDF, "
                "install Tesseract OCR or upload a DOCX/PDF with a text layer.",
                details={"warnings": unified.get("warnings") or [], "kind": kind},
            )
    except Exception:
        quota.release_reservation(db, user, res_key)
        raise

    parsed = unified["profile"]
    raw_text = unified["raw_text"]

    # Store the original privately: uploads/resumes/<user>/<uuid>.<ext>
    target_dir = _resume_upload_root() / str(user.id)
    target_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}{suffix}"
    (target_dir / stored_name).write_bytes(content)
    relative = f"resumes/{user.id}/{stored_name}"

    data = dict(parsed)
    data["source"] = {
        "filename": filename,
        "kind": kind,
        "pages": unified.get("pages", 1),
        "ocr_used": unified.get("ocr_used", False),
        "stored_as": relative,
        "chars": len(raw_text),
        "warnings": unified.get("warnings") or [],
        "extraction_status": unified.get("extraction_status", "complete"),
    }
    data["raw_text"] = raw_text[:20_000]

    ats = local_ats_score(data)
    doc = ResumeDocument(
        user_id=user.id,
        title=(title or Path(filename).stem or "Imported resume")[:160],
        data_json=data,
        ats_score=ats["score"],
        status=RESUME_DRAFT,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    usage = quota.finalize_reservation(db, user, res_key, meta={"filename": filename, "kind": kind})

    return {
        "resume": _to_dict(doc),
        "usage": usage,
        "extraction": {
            "kind": kind,
            "pages": unified.get("pages", 1),
            "ocr_used": unified.get("ocr_used", False),
            "warnings": unified.get("warnings") or [],
            "extraction_status": unified.get("extraction_status", "complete"),
            "project_count": parsed.get("project_count", 0),
            "confidence": parsed.get("confidence", 0.85),
            "missing_sections": parsed.get("missing_sections") or [],
            "detected_sections": parsed.get("detected_sections") or [],
        },
        "ats": ats,
    }


@router.get("/{resume_id}/source")
def download_source(
    resume_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Download the original uploaded document (owner only)."""
    doc = _owned(db, user, resume_id)
    source = (doc.data_json or {}).get("source") or {}
    relative = source.get("stored_as")
    if not relative:
        raise NotFound("This resume has no stored original.")
    root = _resume_upload_root()
    path = (Path(settings.UPLOAD_DIR).resolve() / relative).resolve()
    if root not in path.parents or not path.exists():
        raise NotFound("The stored original is no longer available.")
    return FileResponse(
        path,
        filename=source.get("filename") or path.name,
        media_type="application/pdf" if path.suffix == ".pdf" else None,
    )


@router.get("/usage/summary")
def resume_usage(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    return quota.get_usage_summary(db, user, PRODUCT_RESUME)


@router.get("/{resume_id}")
def get_resume(
    resume_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    return _to_dict(_owned(db, user, resume_id))


@router.patch("/{resume_id}")
def update_resume(
    resume_id: int,
    payload: ResumeUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    doc = _owned(db, user, resume_id)
    if payload.title is not None:
        doc.title = payload.title.strip()
    if payload.template_id is not None:
        doc.template_id = payload.template_id
    if payload.target_role is not None:
        doc.target_role = payload.target_role
    if payload.data is not None:
        doc.data_json = payload.data
    db.commit()
    db.refresh(doc)
    return _to_dict(doc)


@router.post("/{resume_id}/duplicate", status_code=201)
def duplicate_resume(
    resume_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    source = _owned(db, user, resume_id)
    copy = ResumeDocument(
        user_id=user.id,
        title=f"{source.title} (copy)"[:160],
        template_id=source.template_id,
        target_role=source.target_role,
        data_json=source.data_json,
        ats_score=source.ats_score,
        jd_match_score=source.jd_match_score,
        status=RESUME_DRAFT,
    )
    db.add(copy)
    db.commit()
    db.refresh(copy)
    return _to_dict(copy)


@router.delete("/{resume_id}")
def delete_resume(
    resume_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    doc = _owned(db, user, resume_id)
    source = (doc.data_json or {}).get("source") or {}
    relative = source.get("stored_as")
    if relative:
        root = _resume_upload_root()
        path = (Path(settings.UPLOAD_DIR).resolve() / relative).resolve()
        if root in path.parents and path.exists():
            try:
                path.unlink()
            except OSError:
                pass
    db.delete(doc)
    db.commit()
    return {"success": True, "deleted_id": resume_id}


def _ensure_resume_enabled(db: Session, user: Optional[User] = None) -> None:
    if user is not None and quota.is_admin_unlimited_user(user):
        return
    row = db.get(SystemSetting, "ai_settings")
    cfg = row.value_json if row and isinstance(row.value_json, dict) else {}
    enabled = cfg.get("resume_enabled", settings.AI_RESUME_ENABLED)
    if not enabled:
        raise Forbidden("AI Resume Builder is currently disabled by an administrator.")


@router.post("/{resume_id}/generate")
def generate_resume_content(
    resume_id: int,
    job_description: Optional[str] = Query(default=None, max_length=20000),
    apply_changes: bool = Query(default=True),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """One successful generation consumes exactly one unit of quota."""
    _ensure_resume_enabled(db, user)
    doc = _owned(db, user, resume_id)
    res_key = f"generate:{user.id}:{doc.id}:{uuid.uuid4().hex}"
    quota.reserve_usage(
        db,
        user,
        PRODUCT_RESUME,
        METRIC_RESUME,
        quantity=1,
        idempotency_key=res_key,
        reference_type="resume_document",
        reference_id=doc.id,
    )

    payload = dict(doc.data_json or {})
    if doc.target_role and not payload.get("target_role"):
        payload["target_role"] = doc.target_role

    started = time.perf_counter()
    try:
        result = resume_service.generate_resume(payload, job_description)
    except AIProviderError as exc:
        quota.release_reservation(db, user, res_key)
        record_ai_usage(
            db,
            user_id=user.id,
            product="resume_builder",
            operation="generate",
            provider=settings.AI_PROVIDER,
            model=settings.AI_MODEL,
            latency_ms=int((time.perf_counter() - started) * 1000),
            status="error",
            error_message=str(exc),
        )
        # No quota is consumed when the provider fails.
        raise ProviderUnavailable(str(exc))
    except Exception:
        quota.release_reservation(db, user, res_key)
        raise

    latency_ms = int((time.perf_counter() - started) * 1000)
    record_ai_usage(
        db,
        user_id=user.id,
        product="resume_builder",
        operation="generate",
        provider=result.get("provider", settings.AI_PROVIDER),
        model=result["model"],
        prompt_tokens=result.get("prompt_tokens", 0),
        completion_tokens=result.get("completion_tokens", 0),
        latency_ms=latency_ms,
        status="cached" if result.get("cached") else ("fallback" if result.get("local_fallback") else "ok"),
    )

    if apply_changes:
        data = dict(doc.data_json or {})
        if result["summary"]:
            data["summary"] = result["summary"]
        if result["skills"]:
            data["skills"] = result["skills"]
        if result["experience"]:
            data["experience"] = result["experience"]
        if result["projects"]:
            data["projects"] = result["projects"]
        doc.data_json = data
        doc.status = RESUME_COMPLETED

    doc.generated_count += 1
    db.commit()

    usage = quota.finalize_reservation(
        db,
        user,
        res_key,
        meta={"tokens": result["tokens"], "model": result["model"]},
    )
    return {
        "resume": _to_dict(doc),
        "generated": {
            "summary": result["summary"],
            "skills": result["skills"],
            "experience": result["experience"],
            "projects": result["projects"],
        },
        "usage": usage,
        "model": result["model"],
        "local_fallback": bool(result.get("local_fallback")),
        "cached": bool(result.get("cached")),
    }


@router.post("/{resume_id}/optimize")
def optimize_resume(
    resume_id: int,
    payload: OptimizeRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    _ensure_resume_enabled(db, user)
    doc = _owned(db, user, resume_id)
    res_key = f"optimize:{user.id}:{doc.id}:{uuid.uuid4().hex}"
    quota.reserve_usage(
        db,
        user,
        PRODUCT_RESUME,
        METRIC_RESUME_OPTIMIZE,
        quantity=1,
        idempotency_key=res_key,
        reference_type="resume_document",
        reference_id=doc.id,
    )

    started = time.perf_counter()
    try:
        if payload.mode == "bullets":
            bullets = payload.bullets or []
            if not bullets:
                raise ValidationError("Provide the bullets you want improved.")
            result = resume_service.improve_bullets(bullets, doc.target_role)
        else:
            result = resume_service.improve_summary(doc.data_json or {}, doc.target_role)
    except AIProviderError as exc:
        quota.release_reservation(db, user, res_key)
        record_ai_usage(
            db,
            user_id=user.id,
            product="resume_builder",
            operation=f"optimize_{payload.mode}",
            provider=settings.AI_PROVIDER,
            model=settings.AI_MODEL,
            latency_ms=int((time.perf_counter() - started) * 1000),
            status="error",
            error_message=str(exc),
        )
        raise ProviderUnavailable(str(exc))
    except Exception:
        quota.release_reservation(db, user, res_key)
        raise

    record_ai_usage(
        db,
        user_id=user.id,
        product="resume_builder",
        operation=f"optimize_{payload.mode}",
        provider=result.get("provider", settings.AI_PROVIDER),
        model=result["model"],
        prompt_tokens=result.get("prompt_tokens", 0),
        completion_tokens=result.get("completion_tokens", 0),
        latency_ms=int((time.perf_counter() - started) * 1000),
        status="cached" if result.get("cached") else ("fallback" if result.get("local_fallback") else "ok"),
    )

    usage = quota.finalize_reservation(
        db,
        user,
        res_key,
        meta={"tokens": result["tokens"], "mode": payload.mode},
    )
    return {"result": result, "usage": usage}


@router.post("/{resume_id}/ats")
def ats_score(
    resume_id: int,
    job_description: str = Query(min_length=40, max_length=20000),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Read-only analysis: consumes no quota."""
    _ensure_resume_enabled(db, user)
    doc = _owned(db, user, resume_id)
    local = local_ats_score(doc.data_json or {}, job_description)
    started = time.perf_counter()
    try:
        result = resume_service.ats_analysis(doc.data_json or {}, job_description)
    except AIProviderError as exc:
        record_ai_usage(
            db,
            user_id=user.id,
            product="resume_builder",
            operation="ats",
            provider=settings.AI_PROVIDER,
            model=settings.AI_MODEL,
            latency_ms=int((time.perf_counter() - started) * 1000),
            status="error",
            error_message=str(exc),
        )
        raise ProviderUnavailable(str(exc))

    if not result.get("cached"):
        record_ai_usage(
            db,
            user_id=user.id,
            product="resume_builder",
            operation="ats",
            provider=result.get("provider", settings.AI_PROVIDER),
            model=result["model"],
            prompt_tokens=result.get("prompt_tokens", 0),
            completion_tokens=result.get("completion_tokens", 0),
            latency_ms=int((time.perf_counter() - started) * 1000),
            status="fallback" if result.get("local_fallback") else "ok",
        )

    doc.ats_score = result["score"]
    doc.jd_match_score = result["score"]
    db.commit()
    return {"resume_id": doc.id, "local_breakdown": local, **result}


@router.post("/{resume_id}/ats/local")
def local_ats_endpoint(
    resume_id: int,
    job_description: Optional[str] = Query(default=None, max_length=20000),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Deterministic local ATS breakdown (no AI call, no quota)."""
    doc = _owned(db, user, resume_id)
    ats = local_ats_score(doc.data_json or {}, job_description)
    doc.ats_score = ats["score"]
    if job_description:
        doc.jd_match_score = (ats.get("jd_match") or {}).get("percent")
    db.commit()
    return {"resume_id": doc.id, **ats}


def _safe_filename(title: str, ext: str) -> str:
    stem = re.sub(r"[^a-zA-Z0-9._-]+", "_", (title or "resume").strip())[:60] or "resume"
    return f"{stem}.{ext}"


@router.get("/{resume_id}/export/docx")
def export_resume_docx(
    resume_id: int,
    template_id: Optional[str] = Query(default=None, pattern="^(classic|modern|minimal)$"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    _ensure_resume_enabled(db, user)
    doc = _owned(db, user, resume_id)
    ent = quota.check_available(db, user, PRODUCT_RESUME, METRIC_RESUME_DOWNLOAD, 1)
    policy = quota.get_policy(db, PRODUCT_RESUME)
    should_charge = (
        ent.is_admin_unlimited
        or ent.is_free_mode
        or (policy and isinstance(policy.eligible_rule, dict) and policy.eligible_rule.get("enforce_export_quota"))
        or (ent.downloads_limit is not None)
    )
    content = build_resume_docx(
        doc.title, doc.target_role, doc.data_json or {}, template_id or doc.template_id
    )
    if should_charge:
        quota.consume(
            db,
            user,
            PRODUCT_RESUME,
            METRIC_RESUME_DOWNLOAD,
            1,
            reference_type="resume_document",
            reference_id=doc.id,
            meta={"format": "docx"},
        )
    filename = _safe_filename(doc.title, "docx")
    return Response(
        content=content,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/{resume_id}/export/pdf")
def export_resume_pdf(
    resume_id: int,
    template_id: Optional[str] = Query(default=None, pattern="^(classic|modern|minimal)$"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    _ensure_resume_enabled(db, user)
    doc = _owned(db, user, resume_id)
    ent = quota.check_available(db, user, PRODUCT_RESUME, METRIC_RESUME_DOWNLOAD, 1)
    policy = quota.get_policy(db, PRODUCT_RESUME)
    should_charge = (
        ent.is_admin_unlimited
        or ent.is_free_mode
        or (policy and isinstance(policy.eligible_rule, dict) and policy.eligible_rule.get("enforce_export_quota"))
        or (ent.downloads_limit is not None)
    )
    content = build_resume_pdf(
        doc.title, doc.target_role, doc.data_json or {}, template_id or doc.template_id
    )
    if should_charge:
        quota.consume(
            db,
            user,
            PRODUCT_RESUME,
            METRIC_RESUME_DOWNLOAD,
            1,
            reference_type="resume_document",
            reference_id=doc.id,
            meta={"format": "pdf"},
        )
    filename = _safe_filename(doc.title, "pdf")
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )