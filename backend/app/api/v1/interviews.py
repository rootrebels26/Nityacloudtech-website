"""AI Interview Coach API — resume-adaptive, minute-metered, server-authoritative."""
from __future__ import annotations

import os
import time
from datetime import datetime
from math import ceil
from typing import Optional

import httpx
from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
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
from app.services.ai import conversation_service, dialogue_guards, interview_service
from app.services.ai.live_scraper import ensure_role_questions_scraped
from app.services.ai.question_bank import LocalQuestionBankRetriever
from app.services.ai.resume_service import compact_resume_for_ai
from app.services.ai import interview_personalization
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
    include_welcome: bool = False
    interview_mode: str = Field(
        default="full_length",
        pattern="^(hr_behavioral|technical|project_deep_dive|company_job|full_length)$",
    )


class AnswerRequest(BaseModel):
    answer: str = Field(default="", max_length=8000)


class ConverseRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    request_hint: bool = False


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

    # Scrape & cache online/GitHub company + role questions first if bank is sparse
    ensure_role_questions_scraped(
        db,
        role=payload.job_role.strip(),
        company=(payload.company or "").strip() or None,
        difficulty=payload.difficulty,
        min_count=4,
    )

    retrieved = LocalQuestionBankRetriever(db).retrieve(
        role=payload.job_role.strip(),
        difficulty=payload.difficulty,
        company=(payload.company or "").strip() or None,
        limit=6,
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

    first_name = (user.full_name or "there").strip().split()[0]
    company_label = (payload.company or "").strip() or "Nitya CloudTech"
    welcome_greeting = (
        f"Hello {first_name}, welcome to the {company_label} {payload.job_role.strip()} interview! "
        "Before we dive into technical questions, tell me how you're feeling or share a quick 2-sentence "
        "overview of your background — once you reply, we'll step right into your tailored round."
    )

    ranked_projects = interview_personalization.rank_projects_for_role(
        resume_snapshot,
        job_role=payload.job_role.strip(),
        job_description=payload.job_description,
    )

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
            "awaiting_welcome_feedback": bool(payload.include_welcome),
            "interview_mode": payload.interview_mode,
            "ranked_projects": ranked_projects,
        },
        status=INTERVIEW_ACTIVE,
        started_at=now,
        last_activity_at=now,
    )
    db.add(session)
    db.flush()

    now_iso = utcnow().isoformat() + "Z"
    if payload.include_welcome:
        question = {
            "question": welcome_greeting,
            "category": "welcome",
            "focus": "Warm greeting & candidate background alignment",
        }
        raw_res = {"provider": "question_bank", "model": "welcome-stage", "local_fallback": False}
        dialogue_init = [
            {
                "role": "interviewer",
                "intent": "welcome_greeting",
                "text": welcome_greeting,
                "at": now_iso,
            }
        ]
    else:
        started = time.perf_counter()
        resume_project_q = (
            None
            if payload.interview_mode == "technical"
            else interview_personalization.mode_opening_question(
                payload.interview_mode,
                role=payload.job_role.strip(),
                company=(payload.company or "").strip() or None,
                resume=resume_snapshot,
                job_description=session.job_description,
            )
        )
        # Bank-first opening question when no bespoke resume/JD customisation is requested -> 0 AI tokens.
        if resume_project_q is not None:
            question = resume_project_q
            raw_res = {"provider": "resume", "model": "resume-project", "local_fallback": True}
        elif payload.interview_mode != "technical" and not resume_snapshot and not session.job_description and sources:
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
                fallback_q = interview_personalization.mode_opening_question(
                    payload.interview_mode,
                    role=payload.job_role.strip(),
                    company=(payload.company or "").strip() or None,
                    resume=resume_snapshot,
                    job_description=session.job_description,
                )
                if payload.interview_mode == "technical" and fallback_q is not None:
                    question = fallback_q
                    raw_res = {"provider": "resume", "model": "technical-fallback", "local_fallback": True}
                else:
                    db.rollback()
                    record_ai_usage(
                        db,
                        user_id=user.id,
                        product="interview_coach",
                        operation="start_question",
                        provider=settings.AI_PROVIDER,
                        model=settings.AI_MODEL,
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
        dialogue_init = [{"role": "interviewer", "text": question["question"], "at": now_iso}]

    turn = InterviewTurn(
        session_id=session.id,
        seq=1,
        question=question["question"],
        category=str(question.get("category") or "technical")[:32],
        dialogue_json=dialogue_init,
        turn_count=0,
    )
    db.add(turn)
    session.question_count = 1
    db.commit()
    db.refresh(session)

    return {
        "session": _session_payload(session),
        "greeting": welcome_greeting,
        "awaiting_welcome": bool(payload.include_welcome),
        "scraped_sources_count": len(sources),
        "question": {"seq": 1, **question},
        "local_fallback": bool(raw_res.get("local_fallback")),
        "usage": quota.get_usage_summary(db, user, PRODUCT_INTERVIEW),
    }


def _finalize_evaluated_turn(
    db: Session,
    user: User,
    session: InterviewSession,
    current: InterviewTurn,
    answer_text: str,
) -> tuple[dict, Optional[dict], dict]:
    """Evaluate a completed question turn, update competencies, bill minutes, and queue next question."""
    need_next_q = session.question_count < 12 and session.minutes_billed < session.duration_minutes
    asked_topics = [t.question[:80] for t in session.turns]
    started = time.perf_counter()
    try:
        combined = interview_service.evaluate_and_next(
            role=session.job_role,
            company=session.company,
            difficulty=session.difficulty,
            question=current.question,
            answer=answer_text,
            resume_context=session.resume_snapshot_json,
            job_description=session.job_description,
            rolling_summary=session.context_summary or "",
            asked_topics=asked_topics,
            scraped_sources=session.question_sources_json,
            need_next=need_next_q,
        )
    except AIProviderError as exc:
        record_ai_usage(
            db,
            user_id=user.id,
            product="interview_coach",
            operation="evaluate_and_next",
            provider=settings.AI_PROVIDER,
            model=settings.AI_MODEL,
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

    current.answer = answer_text.strip()
    current.score = evaluation["score"]
    current.evaluation_json = evaluation
    if combined.get("rolling_summary"):
        session.context_summary = combined["rolling_summary"][:500]
    scores_list = [t.score for t in session.turns if t.score is not None]
    session.competency_scores_json = {
        "technical": evaluation["technical"],
        "communication": evaluation["communication"],
        "clarity": evaluation["clarity"],
        "running_avg": round(sum(scores_list) / len(scores_list), 1)
        if scores_list
        else evaluation["score"],
    }
    session.last_activity_at = utcnow()
    db.commit()

    usage = _charge(db, user, session, _elapsed_minutes(session))

    eval_out = {
        "score": evaluation["score"],
        "technical": evaluation["technical"],
        "communication": evaluation["communication"],
        "clarity": evaluation["clarity"],
        "strengths": evaluation["strengths"],
        "improvements": evaluation["improvements"],
        "ideal_answer": evaluation["ideal_answer"],
        "local_fallback": bool(evaluation.get("local_fallback")),
        "cached": bool(evaluation.get("cached")),
    }

    next_payload = None
    if session.question_count < 12 and session.minutes_billed < session.duration_minutes:
        next_q = combined.get("next_question") or _unused_bank_question(session)
        if next_q is None:
            q_start = time.perf_counter()
            try:
                next_q, q_raw = _next_question(db, session)
            except AIProviderError:
                return eval_out, None, usage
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
        now_iso = utcnow().isoformat() + "Z"
        db.add(
            InterviewTurn(
                session_id=session.id,
                seq=seq,
                question=next_q["question"],
                category=str(next_q.get("category") or "technical")[:32],
                dialogue_json=[{"role": "interviewer", "text": next_q["question"], "at": now_iso}],
                turn_count=0,
            )
        )
        session.question_count = seq
        db.commit()
        next_payload = {"seq": seq, **next_q}

    return eval_out, next_payload, usage


@router.post("/{session_id}/answer")
def submit_answer(
    session_id: int,
    payload: AnswerRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    _ensure_interview_enabled(db, user)
    session = _owned(db, user, session_id)
    if session.status != INTERVIEW_ACTIVE:
        raise ValidationError("This interview has already been completed.")

    current = session.turns[-1] if session.turns else None
    if current is None or current.answer is not None:
        raise ValidationError("There is no open question to answer.")

    quota.check_available(db, user, PRODUCT_INTERVIEW, METRIC_MINUTE, 1)

    eval_out, next_payload, usage = _finalize_evaluated_turn(
        db, user, session, current, payload.answer
    )
    return {
        "evaluation": eval_out,
        "session": _session_payload(session),
        "usage": usage,
        "next_question": next_payload,
    }


@router.post("/{session_id}/converse")
def converse_interview(
    session_id: int,
    payload: ConverseRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Multi-turn conversational exchange for the active question (probe/hint/advance)."""
    _ensure_interview_enabled(db, user)
    session = _owned(db, user, session_id)
    if session.status != INTERVIEW_ACTIVE:
        raise ValidationError("This interview has already been completed.")

    current = session.turns[-1] if session.turns else None
    if current is None or current.answer is not None:
        raise ValidationError("There is no open question to discuss.")

    quota.check_available(db, user, PRODUCT_INTERVIEW, METRIC_MINUTE, 1)

    msg = payload.message.strip()
    now_iso = utcnow().isoformat() + "Z"
    history = list(current.dialogue_json or [])
    if not history:
        history.append({"role": "interviewer", "text": current.question, "at": now_iso})

    # If the session opened with the personalized welcome turn, candidate's first reply advances smoothly into Q1!
    meta = _billing_meta(session)
    if meta.get("awaiting_welcome_feedback"):
        # A mic check / greeting / meta question is NOT interview feedback. React
        # conversationally and stay in the welcome instead of dumping the opening
        # question - exactly like a real interviewer would.
        welcome_chatter = (
            dialogue_guards.is_audio_check(msg)
            or dialogue_guards.is_meta_inquiry(msg)
            or dialogue_guards.is_greeting_only(msg)
        )
        if (
            welcome_chatter
            and current.last_intent != "welcome_greeting"
            and not dialogue_guards.is_explicit_move_on(msg)
        ):
            proj = interview_personalization.first_project_question(session.resume_snapshot_json)
            proj_name = str((proj or {}).get("project_name") or "").split("|", 1)[0].strip()
            if dialogue_guards.is_audio_check(msg):
                lead = "Yes - you're coming through loud and clear."
            elif dialogue_guards.is_meta_inquiry(msg):
                lead = "I have your resume and profile in front of me."
            elif dialogue_guards.is_greeting_only(msg):
                lead = "Hi, good to meet you."
            else:
                lead = "Great."
            if proj_name:
                nudge = (
                    f' Whenever you are ready, give me a two-sentence background and '
                    f'we\'ll jump straight into your project "{proj_name}".'
                )
            else:
                nudge = (
                    " Whenever you are ready, share a two-sentence overview of your "
                    "background and we'll begin."
                )
            reply_text = lead + nudge
            history.append({"role": "candidate", "text": msg, "is_welcome": True, "at": now_iso})
            history.append(
                {
                    "role": "interviewer",
                    "text": reply_text,
                    "intent": "welcome_greeting",
                    "at": utcnow().isoformat() + "Z",
                }
            )
            current.dialogue_json = history
            current.last_intent = "welcome_greeting"
            session.last_activity_at = utcnow()
            db.commit()
            usage = quota.get_usage_summary(db, user, PRODUCT_INTERVIEW)
            return {
                "turn": {
                    "seq": current.seq,
                    "turn_count": 0,
                    "max_turns": conversation_service.MAX_TURNS_PER_QUESTION,
                    "interviewer_reply": reply_text,
                    "intent": "welcome_greeting",
                    "hint": None,
                    "praised_concept": None,
                    "should_advance": False,
                    "hint_used": False,
                    "dialogue": history,
                    "local_fallback": False,
                },
                "active_question": {
                    "seq": current.seq,
                    "question": current.question,
                    "category": current.category,
                    "focus": "",
                },
                "evaluation": None,
                "next_question": None,
                "session": _session_payload(session),
                "usage": usage,
            }
        meta["awaiting_welcome_feedback"] = False
        session.billing_meta_json = meta
        session.context_summary = f"Candidate intro: {msg[:240]}"[:500]

        sources = session.question_sources_json or []
        _, matched_q = interview_service.extract_answer_bridge(
            msg,
            session.job_role,
            scraped_sources=sources,
            asked_questions=set(),
        )
        resume_project_q = interview_personalization.first_project_question(
            session.resume_snapshot_json
        )
        if resume_project_q is not None:
            q1 = resume_project_q
        elif matched_q is not None:
            q1 = matched_q
        elif not session.resume_snapshot_json and not session.job_description and sources:
            q1 = {
                "question": sources[0]["question"],
                "category": str(sources[0].get("category") or "technical"),
                "focus": str(sources[0].get("focus") or ""),
            }
        else:
            try:
                q1, _ = _next_question(db, session)
            except AIProviderError:
                q1 = (
                    {
                        "question": sources[0]["question"],
                        "category": str(sources[0].get("category") or "technical"),
                        "focus": str(sources[0].get("focus") or ""),
                    }
                    if sources
                    else {
                        "question": f"Walk me through a key {session.job_role} project you have built and its core architecture.",
                        "category": "technical",
                        "focus": session.job_role,
                    }
                )

        first_name = (user.full_name or "there").strip().split()[0]
        if resume_project_q is not None:
            reply_text = (
                "Thanks for that - I've noted your background. Let's start with your "
                f"project: {q1['question']}"
            )
        else:
            reply_text = (
                f"Great to meet you, {first_name}! Let's begin with your first question: {q1['question']}"
            )
        history.append({"role": "candidate", "text": msg, "is_welcome": True, "at": now_iso})
        history.append(
            {
                "role": "interviewer",
                "text": reply_text,
                "intent": "welcome_to_question",
                "at": utcnow().isoformat() + "Z",
            }
        )
        current.question = q1["question"]
        current.category = str(q1.get("category") or "technical")[:32]
        current.dialogue_json = history
        current.turn_count = 0
        current.last_intent = "welcome_to_question"
        session.last_activity_at = utcnow()
        db.commit()
        usage = quota.get_usage_summary(db, user, PRODUCT_INTERVIEW)
        return {
            "turn": {
                "seq": current.seq,
                "turn_count": 0,
                "max_turns": conversation_service.MAX_TURNS_PER_QUESTION,
                "interviewer_reply": reply_text,
                "intent": "welcome_to_question",
                "hint": None,
                "praised_concept": None,
                "should_advance": False,
                "hint_used": False,
                "dialogue": history,
                "local_fallback": False,
            },
            "active_question": {
                "seq": current.seq,
                "question": current.question,
                "category": current.category,
                "focus": str(q1.get("focus") or ""),
            },
            "evaluation": None,
            "next_question": None,
            "session": _session_payload(session),
            "usage": usage,
        }

    is_chatter = (
        dialogue_guards.is_audio_check(msg)
        or dialogue_guards.is_meta_inquiry(msg)
        or dialogue_guards.is_greeting_only(msg)
        or dialogue_guards.is_acknowledgement(msg)
    )
    if not is_chatter and not payload.request_hint:
        current.turn_count = int(current.turn_count or 0) + 1
    turn_index = max(1, int(current.turn_count or 1))

    result = conversation_service.process_turn(
        role=session.job_role,
        company=session.company or "a product team",
        difficulty=session.difficulty,
        question_number=current.seq,
        question_text=current.question,
        candidate_message=msg,
        dialogue_history=history,
        turn_index=turn_index,
        request_hint=payload.request_hint,
        candidate_name=user.full_name or "",
        resume_snapshot=session.resume_snapshot_json,
    )

    history.append({"role": "candidate", "text": msg, "at": now_iso})
    history.append(
        {
            "role": "interviewer",
            "text": result.interviewer_reply,
            "intent": result.intent,
            "at": utcnow().isoformat() + "Z",
        }
    )
    current.dialogue_json = history
    current.last_intent = result.intent
    if result.intent == "hint_and_nudge" or payload.request_hint:
        current.hint_used = True
    session.last_activity_at = utcnow()
    db.commit()

    if not result.should_advance:
        usage = _charge(db, user, session, _elapsed_minutes(session))
        return {
            "turn": {
                "seq": current.seq,
                "turn_count": int(current.turn_count or 0),
                "max_turns": conversation_service.MAX_TURNS_PER_QUESTION,
                "interviewer_reply": result.interviewer_reply,
                "intent": result.intent,
                "hint": result.hint,
                "praised_concept": result.praised_concept,
                "should_advance": False,
                "hint_used": bool(current.hint_used),
                "dialogue": history,
                "local_fallback": result.local_fallback,
            },
            "evaluation": None,
            "next_question": None,
            "session": _session_payload(session),
            "usage": usage,
        }

    # Gather cumulative candidate utterances across this question when advancing
    cand_parts = [
        str(item.get("text") or "").strip()
        for item in history
        if str(item.get("role") or "") in {"candidate", "user"}
        and not item.get("is_welcome")
        and str(item.get("text") or "").strip()
        and not (
            dialogue_guards.is_audio_check(str(item.get("text") or ""))
            or dialogue_guards.is_meta_inquiry(str(item.get("text") or ""))
            or dialogue_guards.is_greeting_only(str(item.get("text") or ""))
            or dialogue_guards.is_acknowledgement(str(item.get("text") or ""))
        )
    ]
    cumulative_text = " ".join(cand_parts).strip() or result.cumulative_answer or msg
    eval_out, next_payload, usage = _finalize_evaluated_turn(
        db, user, session, current, cumulative_text
    )
    return {
        "turn": {
            "seq": current.seq,
            "turn_count": int(current.turn_count or 0),
            "max_turns": conversation_service.MAX_TURNS_PER_QUESTION,
            "interviewer_reply": result.interviewer_reply,
            "intent": result.intent,
            "hint": result.hint,
            "praised_concept": result.praised_concept,
            "should_advance": True,
            "hint_used": bool(current.hint_used),
            "dialogue": history,
            "local_fallback": result.local_fallback,
        },
        "evaluation": eval_out,
        "next_question": next_payload,
        "session": _session_payload(session),
        "usage": usage,
    }


@router.post("/{session_id}/hint")
def request_interview_hint(
    session_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Return a structured mental-model hint for the active question without scoring or advancing."""
    _ensure_interview_enabled(db, user)
    session = _owned(db, user, session_id)
    if session.status != INTERVIEW_ACTIVE:
        raise ValidationError("This interview has already been completed.")

    current = session.turns[-1] if session.turns else None
    if current is None or current.answer is not None:
        raise ValidationError("There is no open question right now.")

    expected_concepts: list[str] = []
    for src in session.question_sources_json or []:
        if str(src.get("question") or "").strip() == current.question.strip():
            focus = str(src.get("focus") or "").strip()
            if focus:
                expected_concepts = [p.strip() for p in focus.split(",") if p.strip()]
            break

    hint_payload = conversation_service.build_hint(
        role=session.job_role,
        company=session.company or "a product team",
        question_text=current.question,
        expected_concepts=expected_concepts,
    )
    now_iso = utcnow().isoformat() + "Z"
    history = list(current.dialogue_json or [])
    if not history:
        history.append({"role": "interviewer", "text": current.question, "at": now_iso})
    history.append(
        {
            "role": "interviewer",
            "text": f"[Hint: {hint_payload['hint_title']}] {hint_payload['hint_text']}",
            "intent": "hint_and_nudge",
            "at": now_iso,
        }
    )
    current.dialogue_json = history
    current.hint_used = True
    current.last_intent = "hint_and_nudge"
    session.last_activity_at = utcnow()
    db.commit()

    return {
        **hint_payload,
        "seq": current.seq,
        "hint_used": True,
        "dialogue": history,
    }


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

    # Evaluate any in-progress turn that already has candidate answers in dialogue_json
    for t in session.turns:
        if t.score is not None:
            continue
        cand_msgs = [
            str(item.get("text") or "").strip()
            for item in (t.dialogue_json or [])
            if str(item.get("role") or "") in {"candidate", "user"}
            and not item.get("is_welcome")
            and str(item.get("text") or "").strip()
            and not (
                dialogue_guards.is_audio_check(str(item.get("text") or ""))
                or dialogue_guards.is_meta_inquiry(str(item.get("text") or ""))
                or dialogue_guards.is_greeting_only(str(item.get("text") or ""))
                or dialogue_guards.is_acknowledgement(str(item.get("text") or ""))
            )
        ]
        if cand_msgs:
            combined_ans = " ".join(cand_msgs)
            try:
                ev = interview_service.evaluate_answer(
                    t.question,
                    combined_ans,
                    session.job_role,
                )
            except AIProviderError:
                ev = {
                    "score": 5.0,
                    "strengths": ["Engaged in the live interview dialogue."],
                    "improvements": ["Provide a complete STAR-structured answer with concrete technical details."],
                    "feedback": "Partial response recorded before ending the session.",
                }
            t.answer = combined_ans
            t.score = float(ev.get("score") or 5.0)
            t.evaluation_json = ev

    turns = [
        {
            "seq": t.seq,
            "question": t.question,
            "answer": t.answer,
            "score": t.score,
            "category": t.category,
            "evaluation": t.evaluation_json,
            "dialogue": t.dialogue_json or [],
        }
        for t in session.turns
    ]
    scored = [t["score"] for t in turns if t["score"] is not None]
    if not scored:
        early_report = {
            "average_score": 0.0,
            "questions_answered": 0,
            "technical": 0.0,
            "communication": 0.0,
            "confidence": 0.0,
            "summary": "Session ended before any interview question was answered.",
            "strengths": ["Completed interview room setup."],
            "improvements": [
                "Answer at least 1–2 interview questions with concrete project examples to generate a full AI performance breakdown."
            ],
            "provider": settings.AI_PROVIDER,
            "model": settings.AI_MODEL,
            "local_fallback": True,
        }
        session.status = INTERVIEW_COMPLETED
        session.ended_at = utcnow()
        session.overall_score = 0.0
        session.report_json = early_report
        db.commit()
        usage = _charge(db, user, session, _elapsed_minutes(session))
        return {
            "session": _session_payload(session),
            "report": session.report_json,
            "usage": usage,
        }

    average = round(sum(scored) / len(scored), 1)
    started = time.perf_counter()
    report = interview_service.build_deep_report(
        role=session.job_role,
        company=session.company or "a product team",
        difficulty=session.difficulty,
        turns=turns,
        average=average,
        rolling_summary=session.context_summary,
    )

    record_ai_usage(
        db,
        user_id=user.id,
        product="interview_coach",
        operation="build_deep_report",
        provider=report.get("provider", settings.AI_PROVIDER),
        model=report["model"],
        prompt_tokens=report.get("prompt_tokens", 0),
        completion_tokens=report.get("completion_tokens", 0),
        latency_ms=int((time.perf_counter() - started) * 1000),
        status="fallback" if report.get("local_fallback") else "ok",
    )

    facets = report.get("facets") if isinstance(report.get("facets"), dict) else {}
    merged_report = {"average_score": average, "questions_answered": len(scored), **report}
    if "technical" not in merged_report and "technical_correctness" in facets:
        merged_report["technical"] = round(float(facets["technical_correctness"]), 1)
    if "communication" not in merged_report and "communication_clarity" in facets:
        merged_report["communication"] = round(float(facets["communication_clarity"]), 1)
    if "confidence" not in merged_report and "answer_structure" in facets:
        merged_report["confidence"] = round(float(facets["answer_structure"]), 1)

    session.status = INTERVIEW_COMPLETED
    session.ended_at = utcnow()
    session.overall_score = average
    session.report_json = merged_report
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
                "category": t.category,
                "dialogue": t.dialogue_json or [],
                "turn_count": int(t.turn_count or 0),
                "last_intent": t.last_intent,
                "hint_used": bool(t.hint_used),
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


@router.post("/analyse-resume")
async def analyse_resume_for_interview(
    file: UploadFile = File(...),
    company: str = Form(default="General"),
    role: str = Form(default="Software Engineer"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Parse an uploaded resume (PDF, DOCX, DOC, TXT, RTF, PNG, JPG, JPEG, WEBP) for Interview Coach setup."""
    from app.services.resume.unified_extractor import _detect_universal_kind, extract_unified_resume_async

    _ensure_interview_enabled(db, user)
    filename = (file.filename or "resume.pdf").strip()
    contents = await file.read()
    await file.close()
    if not contents:
        raise ValidationError("The uploaded file appears to be empty.")
    if len(contents) > 10 * 1024 * 1024:
        raise ValidationError("File exceeds maximum allowed size of 10 MB.")

    kind = _detect_universal_kind(filename, contents)
    if kind == "unsupported":
        raise ValidationError("Unsupported or mismatched resume file format.")

    unified = await extract_unified_resume_async(filename, contents)
    if unified["extraction_status"] in ("unsupported", "failed") or not unified.get("raw_text", "").strip():
        raise ValidationError("Could not extract readable text from this resume.")

    data = dict(unified["profile"]) if isinstance(unified.get("profile"), dict) else {}
    personal = data.get("personal") if isinstance(data.get("personal"), dict) else {}
    skills_raw = data.get("skills") if isinstance(data.get("skills"), list) else []
    prog_langs = [
        s
        for s in skills_raw
        if isinstance(s, str)
        and s.lower()
        in {
            "python",
            "javascript",
            "typescript",
            "java",
            "c++",
            "c",
            "c#",
            "go",
            "rust",
            "sql",
            "scala",
            "r",
            "kotlin",
            "swift",
            "bash",
        }
    ]

    raw_text = str(unified.get("raw_text") or "")
    doc = ResumeDocument(
        user_id=user.id,
        title=filename[:160],
        template_id="modern",
        data_json={**data, "raw_text": raw_text[:20_000]},
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    return {
        "success": True,
        "resume_id": doc.id,
        "filename": filename,
        "file_type": kind.upper(),
        "message": f"Resume parsed successfully for {role} at {company}.",
        "extraction_status": unified.get("extraction_status", "complete"),
        "ocr_used": bool(unified.get("ocr_used")),
        "page_provenance": unified.get("page_provenance") or [],
        "quality_report": unified.get("quality_report") or {},
        "knowledge_graph": unified.get("knowledge_graph") or {},
        "resume_data": {
            "name": data.get("name") or personal.get("full_name") or user.full_name or "",
            "headline": data.get("headline") or "",
            "contact": data.get("contact") or {},
            "summary": data.get("summary") or "",
            "skills": skills_raw[:80],
            "programming_languages": prog_langs[:20],
            "education": data.get("education") or [],
            "projects": data.get("projects") or [],
            "experience": data.get("experience") or [],
            "certifications": data.get("certifications") or [],
            "achievements": data.get("achievements") or [],
            "raw_text": raw_text[:12_000],
        },
    }


@router.post("/transcribe")
async def transcribe_interview_audio(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
) -> dict:
    """Optional Groq Whisper audio transcription fallback; discards audio bytes immediately."""
    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    if not groq_key:
        raise ProviderUnavailable(
            "Whisper transcription service unavailable. Please use browser speech recognition or type your answer."
        )

    audio_bytes = await file.read()
    filename = file.filename or "recording.webm"
    await file.close()
    if not audio_bytes:
        raise ValidationError("Empty audio recording.")

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                "https://api.groq.com/openai/v1/audio/transcriptions",
                headers={"Authorization": f"Bearer {groq_key}"},
                data={"model": "whisper-large-v3-turbo", "response_format": "text", "temperature": "0"},
                files={"file": (filename, audio_bytes, file.content_type or "audio/webm")},
            )
        del audio_bytes
        if resp.status_code >= 400:
            raise ProviderUnavailable("Audio transcription failed. Please type or use browser mic.")
        return {"success": True, "transcript": resp.text.strip(), "confidence": 0.95}
    except ProviderUnavailable:
        raise
    except Exception:
        raise ProviderUnavailable("Audio transcription failed. Please type or use browser mic.")
