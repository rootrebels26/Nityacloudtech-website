"""AI Interview Coach API — resume-adaptive, minute-metered, server-authoritative."""
from __future__ import annotations

import time
from datetime import datetime
from math import ceil
from typing import Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db, utcnow
from app.core.deps import get_current_user
from app.core.errors import (
    Forbidden,
    NotFound,
    ProviderUnavailable,
    QuotaExceeded,
    ValidationError,
)
from app.models.ai import (
    INTERVIEW_ACTIVE,
    INTERVIEW_COMPLETED,
    InterviewSession,
    InterviewTurn,
    ResumeDocument,
)
from app.models.billing import METRIC_MINUTE, PRODUCT_INTERVIEW
from app.models.entitlement import InterviewTemplate, UserTemplateGrant
from app.models.identity import SystemSetting, User
from app.services import quota
from app.services.ai import AIProviderError
from app.services.ai import interview_service
from app.services.ai.question_bank import LocalQuestionBankRetriever
from app.services.ai.resume_service import compact_resume_for_ai
from app.services.ai.telemetry import record_ai_usage

router = APIRouter(prefix="/interviews", tags=["AI Interview Coach"])

DEFAULT_GRACE_SECONDS = 30
DEFAULT_MAX_HEARTBEAT_GAP_SECONDS = 90


class InterviewCreate(BaseModel):
    job_role: str = Field(min_length=2, max_length=160)
    company: Optional[str] = Field(default=None, max_length=120)
    experience_level: str = Field(
        default="mid", pattern="^(student|fresher|junior|mid|senior|lead)$"
    )
    difficulty: str = Field(default="medium", pattern="^(easy|medium|hard)$")
    duration_minutes: int = Field(default=30, ge=5, le=120)
    resume_id: Optional[int] = Field(default=None, ge=1)
    template_id: Optional[int] = Field(default=None, ge=1)
    job_description: Optional[str] = Field(default=None, max_length=10000)


class AnswerRequest(BaseModel):
    answer: str = Field(default="", max_length=8000)


def _ensure_interview_enabled(db: Session, user: Optional[User] = None) -> None:
    if user is not None and quota.is_admin_unlimited_user(user):
        return
    row = db.get(SystemSetting, "ai_settings")
    cfg = row.value_json if row and isinstance(row.value_json, dict) else {}
    enabled = cfg.get("interview_enabled", settings.AI_INTERVIEW_ENABLED)
    if not enabled:
        raise Forbidden("AI Interview Coach is currently disabled by an administrator.")


def _owned(db: Session, user: User, session_id: int) -> InterviewSession:
    session = db.execute(
        select(InterviewSession).where(
            InterviewSession.id == session_id,
            InterviewSession.user_id == user.id,
            InterviewSession.is_admin_test.is_(False),
        )
    ).scalar_one_or_none()
    if session is None:
        raise NotFound("Interview session not found.")
    return session


def _billing_meta(session: InterviewSession) -> dict:
    meta = dict(session.billing_meta_json or {})
    if "active_seconds" not in meta:
        meta["active_seconds"] = 0.0
    if "paused" not in meta:
        meta["paused"] = False
    if "grace_seconds" not in meta:
        meta["grace_seconds"] = DEFAULT_GRACE_SECONDS
    if "max_heartbeat_gap_seconds" not in meta:
        meta["max_heartbeat_gap_seconds"] = DEFAULT_MAX_HEARTBEAT_GAP_SECONDS
    return meta


def _parse_iso(raw: Optional[str]) -> Optional[datetime]:
    if not raw:
        return None
    try:
        return datetime.fromisoformat(raw.replace("Z", ""))
    except ValueError:
        return None


def _accumulate_active_seconds(session: InterviewSession, now: Optional[datetime] = None) -> float:
    """Advance active time using capped heartbeat intervals; never count pauses or idle gaps."""
    now = now or utcnow()
    meta = _billing_meta(session)
    active = float(meta.get("active_seconds") or 0.0)
    if meta.get("paused"):
        return active

    last_hb = _parse_iso(meta.get("last_heartbeat_at")) or session.last_activity_at or session.started_at
    gap = max(0.0, (now - last_hb).total_seconds())
    max_gap = float(meta.get("max_heartbeat_gap_seconds") or DEFAULT_MAX_HEARTBEAT_GAP_SECONDS)
    active += min(gap, max_gap)
    meta["active_seconds"] = round(active, 2)
    meta["last_heartbeat_at"] = now.isoformat()
    session.billing_meta_json = meta
    return active


def _session_payload(session: InterviewSession) -> dict:
    meta = _billing_meta(session)
    return {
        "id": session.id,
        "job_role": session.job_role,
        "company": session.company,
        "experience_level": session.experience_level,
        "difficulty": session.difficulty,
        "duration_minutes": session.duration_minutes,
        "resume_id": session.resume_id,
        "has_resume": bool(session.resume_snapshot_json),
        "has_job_description": bool(session.job_description),
        "question_sources": session.question_sources_json or [],
        "status": session.status,
        "question_count": session.question_count,
        "minutes_billed": session.minutes_billed,
        "active_seconds": int(meta.get("active_seconds") or 0),
        "paused": bool(meta.get("paused")),
        "grace_seconds": int(meta.get("grace_seconds") or DEFAULT_GRACE_SECONDS),
        "context_summary": session.context_summary,
        "competency_scores": session.competency_scores_json,
        "overall_score": session.overall_score,
        "started_at": session.started_at.isoformat() + "Z",
        "ended_at": session.ended_at.isoformat() + "Z" if session.ended_at else None,
    }


def _charge(db: Session, user: User, session: InterviewSession, target_minutes: int) -> dict:
    """Atomically bill the delta between target and already-billed minutes."""
    locked = db.execute(
        select(InterviewSession)
        .where(InterviewSession.id == session.id)
        .with_for_update()
    ).scalar_one()

    target = max(0, min(int(target_minutes), locked.duration_minutes))
    delta = target - locked.minutes_billed
    if delta <= 0:
        return quota.get_usage_summary(db, user, PRODUCT_INTERVIEW)

    try:
        usage = quota.consume(
            db,
            user,
            PRODUCT_INTERVIEW,
            METRIC_MINUTE,
            delta,
            reference_type="interview_session",
            reference_id=locked.id,
            meta={"role": locked.job_role, "target_minutes": target},
            commit=False,
        )
    except QuotaExceeded:
        locked.status = INTERVIEW_COMPLETED
        locked.ended_at = utcnow()
        db.commit()
        raise

    locked.minutes_billed = target
    db.commit()
    db.refresh(session)
    return usage


def _elapsed_minutes(session: InterviewSession, now: Optional[datetime] = None) -> int:
    """Compute billable active minutes excluding pauses, disconnects, and grace window."""
    meta = _billing_meta(session)
    active = _accumulate_active_seconds(session, now=now)
    grace = float(meta.get("grace_seconds") or DEFAULT_GRACE_SECONDS)
    if active <= grace:
        return 0
    return max(0, ceil(active / 60.0))


def _next_question(db: Session, session: InterviewSession) -> tuple[dict, dict]:
    turns = [
        {"seq": t.seq, "question": t.question, "answer": t.answer}
        for t in session.turns
    ]
    topics = [
        f"{item.get('question', '')} ({item.get('focus', '')})"
        for item in (session.question_sources_json or [])[:4]
    ]
    result = interview_service.generate_questions(
        session.job_role,
        session.company,
        session.experience_level,
        session.difficulty,
        count=1,
        resume_context=session.resume_snapshot_json,
        job_description=session.job_description,
        previous_turns=turns,
        reference_topics=topics,
        rolling_summary=session.context_summary,
    )
    return result["questions"][0], result


def _unused_bank_question(session: InterviewSession) -> Optional[dict]:
    asked = {t.question.strip().lower() for t in session.turns}
    for src in session.question_sources_json or []:
        q_text = str(src.get("question") or "").strip()
        if q_text and q_text.lower() not in asked:
            return {
                "question": q_text,
                "category": str(src.get("category") or "technical"),
                "focus": str(src.get("focus") or ""),
            }
    return None


def _user_template_grant(
    db: Session, user: User, template_id: int
) -> Optional[UserTemplateGrant]:
    now = utcnow()
    return db.execute(
        select(UserTemplateGrant).where(
            UserTemplateGrant.user_id == user.id,
            UserTemplateGrant.template_id == template_id,
            UserTemplateGrant.revoked_at.is_(None),
            (UserTemplateGrant.expires_at.is_(None)) | (UserTemplateGrant.expires_at > now),
        )
    ).scalar_one_or_none()


@router.get("/templates")
def list_authorized_templates(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    """List curated interview templates with explicit backend access status."""
    templates = db.execute(
        select(InterviewTemplate)
        .where(InterviewTemplate.is_active.is_(True))
        .order_by(InterviewTemplate.is_default.desc(), InterviewTemplate.id)
    ).scalars().all()
    is_admin = quota.is_admin_unlimited_user(user)
    items = []
    for t in templates:
        grant = _user_template_grant(db, user, t.id)
        allowed = is_admin or t.is_default or grant is not None
        items.append(
            {
                "id": t.id,
                "slug": t.slug,
                "title": t.title,
                "role_title": t.role_title,
                "category": t.category,
                "difficulty": t.difficulty,
                "description": t.description,
                "prompts": t.prompts_json or [],
                "is_default": t.is_default,
                "allowed": allowed,
                "grant_source": (
                    "admin_unlimited"
                    if is_admin
                    else ("default" if t.is_default else (grant.source if grant else None))
                ),
                "expires_at": grant.expires_at.isoformat() + "Z"
                if grant and grant.expires_at
                else None,
            }
        )
    return {"items": items}


@router.post("", status_code=201)
def start_interview(
    payload: InterviewCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    _ensure_interview_enabled(db, user)
    quota.check_available(db, user, PRODUCT_INTERVIEW, METRIC_MINUTE, 1)

    chosen_template: Optional[InterviewTemplate] = None
    if payload.template_id is not None:
        chosen_template = db.get(InterviewTemplate, payload.template_id)
        if chosen_template is None or not chosen_template.is_active:
            raise NotFound("Interview template not found.")
        if (
            not quota.is_admin_unlimited_user(user)
            and not chosen_template.is_default
            and _user_template_grant(db, user, chosen_template.id) is None
        ):
            raise Forbidden("You do not have an active entitlement for this interview template.")

    resume_snapshot = None
    resume_id = None
    if payload.resume_id is not None:
        doc = db.execute(
            select(ResumeDocument).where(
                ResumeDocument.id == payload.resume_id,
                ResumeDocument.user_id == user.id,
            )
        ).scalar_one_or_none()
        if doc is None:
            raise NotFound("Selected resume not found.")
        resume_id = doc.id
        resume_snapshot = compact_resume_for_ai(doc.data_json or {})

    retrieved = LocalQuestionBankRetriever(db).retrieve(
        role=payload.job_role.strip(),
        difficulty=payload.difficulty,
        company=(payload.company or "").strip() or None,
        limit=4,
    )
    sources = [
        {
            "question": q.question,
            "category": q.category,
            "focus": q.focus,
            "summary": q.summary,
            "source_url": q.source_url,
            "source_confidence": q.source_confidence,
            "retrieved_at": q.retrieved_at,
        }
        for q in retrieved
    ]

    now = utcnow()
    session = InterviewSession(
        user_id=user.id,
        job_role=payload.job_role.strip(),
        company=(payload.company or "").strip() or None,
        experience_level=payload.experience_level,
        difficulty=payload.difficulty,
        duration_minutes=payload.duration_minutes,
        resume_id=resume_id,
        template_id=chosen_template.id if chosen_template else None,
        job_description=(payload.job_description or "").strip() or None,
        resume_snapshot_json=resume_snapshot,
        question_sources_json=sources,
        billing_meta_json={
            "active_seconds": 0.0,
            "paused": False,
            "paused_at": None,
            "last_heartbeat_at": now.isoformat(),
            "grace_seconds": DEFAULT_GRACE_SECONDS,
            "max_heartbeat_gap_seconds": DEFAULT_MAX_HEARTBEAT_GAP_SECONDS,
        },
        status=INTERVIEW_ACTIVE,
        started_at=now,
        last_activity_at=now,
    )
    db.add(session)
    db.flush()

    started = time.perf_counter()
    # Bank-first opening question when no bespoke resume/JD customisation is requested -> 0 AI tokens.
    if not resume_snapshot and not session.job_description and sources:
        question = {
            "question": sources[0]["question"],
            "category": sources[0]["category"],
            "focus": sources[0]["focus"],
        }
        raw_res = {"provider": "question_bank", "model": "curated-bank", "local_fallback": False}
    else:
        try:
            question, raw_res = _next_question(db, session)
        except AIProviderError as exc:
            db.rollback()
            record_ai_usage(
                db,
                user_id=user.id,
                product="interview_coach",
                operation="start_question",
                provider=settings.AI_PROVIDER,
                model=settings.DEEPSEEK_MODEL,
                latency_ms=int((time.perf_counter() - started) * 1000),
                status="error",
                error_message=str(exc),
            )
            raise ProviderUnavailable(str(exc))

        record_ai_usage(
            db,
            user_id=user.id,
            product="interview_coach",
            operation="start_question",
            provider=raw_res.get("provider", settings.AI_PROVIDER),
            model=raw_res["model"],
            prompt_tokens=raw_res.get("prompt_tokens", 0),
            completion_tokens=raw_res.get("completion_tokens", 0),
            latency_ms=int((time.perf_counter() - started) * 1000),
            status="fallback" if raw_res.get("local_fallback") else "ok",
        )

    turn = InterviewTurn(session_id=session.id, seq=1, question=question["question"])
    db.add(turn)
    session.question_count = 1
    db.commit()
    db.refresh(session)

    return {
        "session": _session_payload(session),
        "question": {"seq": 1, **question},
        "local_fallback": bool(raw_res.get("local_fallback")),
        "usage": quota.get_usage_summary(db, user, PRODUCT_INTERVIEW),
    }


@router.post("/{session_id}/answer")
def submit_answer(
    session_id: int,
    payload: AnswerRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    _ensure_interview_enabled(db)
    session = _owned(db, user, session_id)
    if session.status != INTERVIEW_ACTIVE:
        raise ValidationError("This interview has already been completed.")

    current = session.turns[-1] if session.turns else None
    if current is None or current.answer is not None:
        raise ValidationError("There is no open question to answer.")

    quota.check_available(db, user, PRODUCT_INTERVIEW, METRIC_MINUTE, 1)

    need_next_q = session.question_count < 12 and session.minutes_billed < session.duration_minutes
    asked_topics = [t.question[:80] for t in session.turns]
    started = time.perf_counter()
    try:
        combined = interview_service.evaluate_and_next(
            role=session.job_role,
            difficulty=session.difficulty,
            question=current.question,
            answer=payload.answer,
            resume_context=session.resume_snapshot_json,
            job_description=session.job_description,
            rolling_summary=session.context_summary or "",
            asked_topics=asked_topics,
            need_next=need_next_q,
        )
    except AIProviderError as exc:
        record_ai_usage(
            db,
            user_id=user.id,
            product="interview_coach",
            operation="evaluate_and_next",
            provider=settings.AI_PROVIDER,
            model=settings.DEEPSEEK_MODEL,
            latency_ms=int((time.perf_counter() - started) * 1000),
            status="error",
            error_message=str(exc),
        )
        raise ProviderUnavailable(str(exc))

    evaluation = combined["evaluation"]
    if not evaluation.get("cached") and evaluation.get("provider") != "deterministic":
        record_ai_usage(
            db,
            user_id=user.id,
            product="interview_coach",
            operation="evaluate_and_next",
            provider=evaluation.get("provider", settings.AI_PROVIDER),
            model=evaluation["model"],
            prompt_tokens=evaluation.get("prompt_tokens", 0),
            completion_tokens=evaluation.get("completion_tokens", 0),
            latency_ms=int((time.perf_counter() - started) * 1000),
            status="fallback" if evaluation.get("local_fallback") else "ok",
        )

    current.answer = payload.answer.strip()
    current.score = evaluation["score"]
    current.evaluation_json = evaluation
    if combined.get("rolling_summary"):
        session.context_summary = combined["rolling_summary"][:500]
    scores_list = [t.score for t in session.turns if t.score is not None]
    session.competency_scores_json = {
        "technical": evaluation["technical"],
        "communication": evaluation["communication"],
        "clarity": evaluation["clarity"],
        "running_avg": round(sum(scores_list) / len(scores_list), 1) if scores_list else evaluation["score"],
    }
    session.last_activity_at = utcnow()
    db.commit()

    usage = _charge(db, user, session, _elapsed_minutes(session))

    response = {
        "evaluation": {
            "score": evaluation["score"],
            "technical": evaluation["technical"],
            "communication": evaluation["communication"],
            "clarity": evaluation["clarity"],
            "strengths": evaluation["strengths"],
            "improvements": evaluation["improvements"],
            "ideal_answer": evaluation["ideal_answer"],
            "local_fallback": bool(evaluation.get("local_fallback")),
            "cached": bool(evaluation.get("cached")),
        },
        "session": _session_payload(session),
        "usage": usage,
        "next_question": None,
    }

    if session.question_count < 12 and session.minutes_billed < session.duration_minutes:
        next_q = combined.get("next_question") or _unused_bank_question(session)
        if next_q is None:
            q_start = time.perf_counter()
            try:
                next_q, q_raw = _next_question(db, session)
            except AIProviderError:
                return response
            record_ai_usage(
                db,
                user_id=user.id,
                product="interview_coach",
                operation="followup_question",
                provider=q_raw.get("provider", settings.AI_PROVIDER),
                model=q_raw["model"],
                prompt_tokens=q_raw.get("prompt_tokens", 0),
                completion_tokens=q_raw.get("completion_tokens", 0),
                latency_ms=int((time.perf_counter() - q_start) * 1000),
                status="fallback" if q_raw.get("local_fallback") else "ok",
            )
        seq = session.question_count + 1
        db.add(InterviewTurn(session_id=session.id, seq=seq, question=next_q["question"]))
        session.question_count = seq
        db.commit()
        response["next_question"] = {"seq": seq, **next_q}

    return response


@router.post("/{session_id}/heartbeat")
def heartbeat_interview(
    session_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Server-authoritative active time tracking; excludes pauses and long idle gaps."""
    session = _owned(db, user, session_id)
    if session.status != INTERVIEW_ACTIVE:
        return {
            "session": _session_payload(session),
            "usage": quota.get_usage_summary(db, user, PRODUCT_INTERVIEW),
        }
    session.last_activity_at = utcnow()
    target = _elapsed_minutes(session)
    db.commit()
    usage = _charge(db, user, session, target)
    return {"session": _session_payload(session), "usage": usage}


@router.post("/{session_id}/pause")
def pause_interview(
    session_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Pause the interview timer without counting paused duration or calling AI."""
    session = _owned(db, user, session_id)
    if session.status != INTERVIEW_ACTIVE:
        raise ValidationError("Only active sessions can be paused.")
    now = utcnow()
    _accumulate_active_seconds(session, now=now)
    meta = _billing_meta(session)
    meta["paused"] = True
    meta["paused_at"] = now.isoformat()
    session.billing_meta_json = meta
    db.commit()
    return {"session": _session_payload(session)}


@router.post("/{session_id}/resume")
def resume_interview(
    session_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Resume active tracking from now so the paused span is never billed."""
    session = _owned(db, user, session_id)
    if session.status != INTERVIEW_ACTIVE:
        raise ValidationError("Only active sessions can be resumed.")
    now = utcnow()
    meta = _billing_meta(session)
    meta["paused"] = False
    meta["paused_at"] = None
    meta["last_heartbeat_at"] = now.isoformat()
    session.billing_meta_json = meta
    session.last_activity_at = now
    db.commit()
    return {"session": _session_payload(session)}


@router.post("/{session_id}/finish")
def finish_interview(
    session_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    session = _owned(db, user, session_id)
    if session.status == INTERVIEW_COMPLETED and session.report_json:
        return {
            "session": _session_payload(session),
            "report": session.report_json,
            "usage": quota.get_usage_summary(db, user, PRODUCT_INTERVIEW),
        }

    turns = [
        {"seq": t.seq, "question": t.question, "answer": t.answer, "score": t.score}
        for t in session.turns
    ]
    scored = [t["score"] for t in turns if t["score"] is not None]
    if not scored:
        raise ValidationError("Answer at least one question before finishing.")

    average = round(sum(scored) / len(scored), 1)

    started = time.perf_counter()
    try:
        report = interview_service.build_report(
            session.job_role,
            turns,
            average,
            rolling_summary=session.context_summary,
        )
    except AIProviderError as exc:
        record_ai_usage(
            db,
            user_id=user.id,
            product="interview_coach",
            operation="build_report",
            provider=settings.AI_PROVIDER,
            model=settings.DEEPSEEK_MODEL,
            latency_ms=int((time.perf_counter() - started) * 1000),
            status="error",
            error_message=str(exc),
        )
        raise ProviderUnavailable(str(exc))

    record_ai_usage(
        db,
        user_id=user.id,
        product="interview_coach",
        operation="build_report",
        provider=report.get("provider", settings.AI_PROVIDER),
        model=report["model"],
        prompt_tokens=report.get("prompt_tokens", 0),
        completion_tokens=report.get("completion_tokens", 0),
        latency_ms=int((time.perf_counter() - started) * 1000),
        status="fallback" if report.get("local_fallback") else "ok",
    )

    session.status = INTERVIEW_COMPLETED
    session.ended_at = utcnow()
    session.overall_score = average
    session.report_json = {"average_score": average, "questions_answered": len(scored), **report}
    db.commit()

    usage = _charge(db, user, session, _elapsed_minutes(session))

    return {
        "session": _session_payload(session),
        "report": session.report_json,
        "usage": usage,
    }


@router.get("")
def list_interviews(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    stmt = (
        select(InterviewSession)
        .where(
            InterviewSession.user_id == user.id,
            InterviewSession.is_admin_test.is_(False),
        )
        .order_by(InterviewSession.started_at.desc())
        .limit(50)
    )
    if status_filter:
        stmt = stmt.where(InterviewSession.status == status_filter)
    rows = db.execute(stmt).scalars().all()
    return {"items": [_session_payload(s) for s in rows], "count": len(rows)}


@router.get("/{session_id}")
def get_interview(
    session_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    session = _owned(db, user, session_id)
    return {
        "session": _session_payload(session),
        "turns": [
            {
                "seq": t.seq,
                "question": t.question,
                "answer": t.answer,
                "score": t.score,
                "evaluation": t.evaluation_json,
            }
            for t in session.turns
        ],
        "report": session.report_json,
    }


@router.get("/{session_id}/report")
def get_report(
    session_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> dict:
    session = _owned(db, user, session_id)
    if not session.report_json:
        raise NotFound("This interview has no report yet. Finish the interview first.")
    return {"session": _session_payload(session), "report": session.report_json}
