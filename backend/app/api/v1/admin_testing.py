"""Admin Product Testing Center — isolated from student quotas and student records.

Every endpoint requires an authenticated platform admin (SUPER_ADMIN or ADMIN).
No student credit, UsageCounter, or student data is ever read or mutated here.
"""
from __future__ import annotations

import time
from typing import Optional

from fastapi import APIRouter, Depends, File, Request, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.admin import _audit
from app.core.config import settings
from app.core.db import get_db, utcnow
from app.core.deps import require_admin
from app.core.errors import NotFound, ProviderUnavailable, ValidationError
from app.models.ai import (
    INTERVIEW_ACTIVE,
    INTERVIEW_COMPLETED,
    InterviewSession,
    InterviewTurn,
)
from app.models.identity import User
from app.services.ai import AIProviderError, interview_service, resume_service
from app.services.ai.question_bank import LocalQuestionBankRetriever
from app.services.ai.telemetry import record_ai_usage
from app.services.resume.export import build_resume_docx, build_resume_pdf
from app.services.resume.extract import detect_kind, extract as extract_resume_text
from app.services.resume.parse import local_ats_score, parse_resume

router = APIRouter(prefix="/admin/testing", tags=["Admin · Testing Center"])

SAMPLE_RESUMES = {
    "data_engineer": {
        "title": "Sample Data Engineer Resume (Fixture)",
        "target_role": "Microsoft Fabric Data Engineer",
        "data": {
            "contact": {
                "name": "Test Fixture Candidate",
                "email": "fixture.candidate@example.invalid",
                "phone": "+91 90000 00000",
                "location": "Bengaluru, India",
            },
            "summary": "Data engineer experienced in Python, SQL, PySpark, and Lakehouse ETL pipelines.",
            "skills": ["Python", "SQL", "Microsoft Fabric", "PySpark", "Delta Lake", "Power BI", "Azure"],
            "experience": [
                {
                    "title": "Data Engineer",
                    "company": "Sample Analytics Corp",
                    "duration": "2023-Present",
                    "bullets": [
                        "Built Bronze-Silver-Gold ingestion pipelines in Microsoft Fabric handling 4M daily rows.",
                        "Reduced SQL transformation runtime by 35% through Delta table partitioning.",
                    ],
                }
            ],
            "projects": [
                {
                    "name": "Real-time Retail Lakehouse",
                    "bullets": ["Ingested clickstream events into OneLake Delta tables and Power BI."],
                }
            ],
            "education": [{"raw": "B.Tech in Computer Science (Fixture University, 2022)"}],
            "certifications": ["Microsoft Certified: Fabric Analytics Engineer Associate"],
        },
        "job_description": (
            "Looking for a Data Engineer skilled in Microsoft Fabric, OneLake, PySpark, SQL, "
            "Delta Lake, Dataflows Gen2, CI/CD, and Power BI reporting."
        ),
    },
    "power_bi_analyst": {
        "title": "Sample Power BI Analyst Resume (Fixture)",
        "target_role": "Data Analyst / Power BI Developer",
        "data": {
            "contact": {
                "name": "Sample Analyst Fixture",
                "email": "analyst.fixture@example.invalid",
            },
            "summary": "Analyst building executive Power BI dashboards, DAX models, and SQL reporting pipelines.",
            "skills": ["Power BI", "DAX", "SQL", "Excel", "Data Modelling"],
            "experience": [
                {
                    "title": "Junior Data Analyst",
                    "company": "Fixture Retail Ltd",
                    "duration": "2023-Present",
                    "bullets": ["Automated weekly KPI dashboards in Power BI saving 8 hours/week."],
                }
            ],
            "projects": [],
            "education": [{"raw": "BCA (Sample Institute, 2023)"}],
        },
        "job_description": (
            "Seeking a Power BI Analyst with strong SQL, DAX, star-schema data modelling, "
            "Power Query, and stakeholder dashboard storytelling."
        ),
    },
}


class ResumeTestRequest(BaseModel):
    fixture_key: str = Field(default="data_engineer")
    job_description: Optional[str] = Field(default=None, max_length=10000)
    template_id: str = Field(default="classic", pattern="^(classic|modern|minimal)$")
    run_ai_generation: bool = True
    custom_data: Optional[dict] = None


class InterviewTestStart(BaseModel):
    job_role: str = Field(default="Data Engineer", min_length=2, max_length=160)
    company: Optional[str] = Field(default="Sample Product Co", max_length=120)
    experience_level: str = Field(default="mid", pattern="^(student|fresher|junior|mid|senior|lead)$")
    difficulty: str = Field(default="medium", pattern="^(easy|medium|hard)$")
    fixture_key: str = Field(default="data_engineer")
    job_description: Optional[str] = Field(default=None, max_length=8000)


class InterviewTestAnswer(BaseModel):
    answer: str = Field(min_length=1, max_length=8000)


@router.get("/fixtures")
def list_fixtures(admin: User = Depends(require_admin)) -> dict:
    return {
        "fixtures": [
            {"key": key, "title": val["title"], "target_role": val["target_role"], "data": val["data"], "job_description": val["job_description"]}
            for key, val in SAMPLE_RESUMES.items()
        ],
        "ai_status": {
            "provider": settings.AI_PROVIDER,
            "configured": settings.ai_configured,
            "local_fallback": settings.use_local_ai_fallback,
        },
    }


@router.post("/resume/parse")
def test_resume_parse(
    file: UploadFile = File(...),
    admin: User = Depends(require_admin),
) -> dict:
    """Stateless upload & parse test — stores nothing on disk and uses zero AI credits."""
    limit = settings.MAX_UPLOAD_MB * 1024 * 1024
    content = file.file.read(limit + 1)
    if not content or len(content) > limit:
        raise ValidationError("Provide a non-empty PDF or DOCX within the size limit.")
    filename = (file.filename or "test.pdf").strip()
    kind = detect_kind(filename, content)
    if kind not in ("pdf", "docx"):
        raise ValidationError("File content is not a valid PDF or DOCX.", details={"detected": kind})

    t0 = time.perf_counter()
    extraction = extract_resume_text(filename, content)
    parsed = parse_resume(extraction.text) if extraction.text.strip() else {}
    ats = local_ats_score(parsed) if parsed else None
    return {
        "ok": bool(extraction.text.strip()),
        "elapsed_ms": round((time.perf_counter() - t0) * 1000, 1),
        "kind": kind,
        "pages": extraction.pages,
        "ocr_used": extraction.ocr_used,
        "warnings": extraction.warnings,
        "parsed": parsed,
        "local_ats": ats,
    }


@router.post("/resume/run")
def test_resume_suite(
    payload: ResumeTestRequest,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    """End-to-end diagnostic of Resume Builder (ATS, AI generation, PDF & DOCX rendering)."""
    fixture = SAMPLE_RESUMES.get(payload.fixture_key) or SAMPLE_RESUMES["data_engineer"]
    data = payload.custom_data or fixture["data"]
    jd = (payload.job_description or fixture["job_description"]).strip()
    target_role = fixture["target_role"]

    diagnostics: dict = {"checks": {}, "timings_ms": {}}

    t0 = time.perf_counter()
    local_ats = local_ats_score(data, jd)
    diagnostics["timings_ms"]["local_ats"] = round((time.perf_counter() - t0) * 1000, 1)
    diagnostics["checks"]["local_ats"] = {"ok": True, "score": local_ats["score"]}

    # AI ATS + Generation (does not consume student quota)
    ai_ats = None
    ai_gen = None
    if payload.run_ai_generation:
        t_ai = time.perf_counter()
        try:
            ai_ats = resume_service.ats_analysis(data, jd)
            ai_gen = resume_service.generate_resume({**data, "target_role": target_role}, jd)
            record_ai_usage(
                db,
                user_id=admin.id,
                product="resume_builder",
                operation="admin_test_suite",
                provider=ai_gen.get("provider", settings.AI_PROVIDER),
                model=ai_gen["model"],
                prompt_tokens=ai_gen.get("prompt_tokens", 0) + ai_ats.get("prompt_tokens", 0),
                completion_tokens=ai_gen.get("completion_tokens", 0) + ai_ats.get("completion_tokens", 0),
                latency_ms=int((time.perf_counter() - t_ai) * 1000),
                status="fallback" if ai_gen.get("local_fallback") else "ok",
                is_admin_test=True,
            )
            diagnostics["checks"]["ai_pipeline"] = {
                "ok": True,
                "model": ai_gen["model"],
                "local_fallback": bool(ai_gen.get("local_fallback")),
                "ats_score": ai_ats["score"],
            }
        except AIProviderError as exc:
            record_ai_usage(
                db,
                user_id=admin.id,
                product="resume_builder",
                operation="admin_test_suite",
                provider=settings.AI_PROVIDER,
                model=settings.DEEPSEEK_MODEL,
                latency_ms=int((time.perf_counter() - t_ai) * 1000),
                status="error",
                error_message=str(exc),
                is_admin_test=True,
            )
            diagnostics["checks"]["ai_pipeline"] = {"ok": False, "error": str(exc)}
        diagnostics["timings_ms"]["ai_pipeline"] = round((time.perf_counter() - t_ai) * 1000, 1)

    t_pdf = time.perf_counter()
    pdf_bytes = build_resume_pdf(fixture["title"], target_role, data, payload.template_id)
    diagnostics["timings_ms"]["pdf_export"] = round((time.perf_counter() - t_pdf) * 1000, 1)
    diagnostics["checks"]["pdf_export"] = {
        "ok": pdf_bytes.startswith(b"%PDF-"),
        "bytes": len(pdf_bytes),
        "template_id": payload.template_id,
    }

    t_docx = time.perf_counter()
    docx_bytes = build_resume_docx(fixture["title"], target_role, data)
    diagnostics["timings_ms"]["docx_export"] = round((time.perf_counter() - t_docx) * 1000, 1)
    diagnostics["checks"]["docx_export"] = {
        "ok": docx_bytes.startswith(b"PK\x03\x04"),
        "bytes": len(docx_bytes),
    }

    _audit(
        db,
        admin,
        request,
        "testing.resume_run",
        "admin_testing",
        payload.fixture_key,
        after={"template": payload.template_id, "ai": payload.run_ai_generation},
    )
    db.commit()

    return {
        "isolated": True,
        "student_credits_touched": False,
        "diagnostics": diagnostics,
        "local_ats": local_ats,
        "ai_ats": ai_ats,
        "generated_preview": ai_gen,
    }


@router.post("/interview/start", status_code=201)
def test_interview_start(
    payload: InterviewTestStart,
    request: Request,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    """Start an isolated Admin Testing Center interview session (never bills student credits)."""
    fixture = SAMPLE_RESUMES.get(payload.fixture_key) or SAMPLE_RESUMES["data_engineer"]
    retrieved = LocalQuestionBankRetriever(db).retrieve(
        role=payload.job_role.strip(),
        difficulty=payload.difficulty,
        company=payload.company,
        limit=4,
    )
    sources = [
        {
            "question": q.question,
            "category": q.category,
            "focus": q.focus,
            "source_url": q.source_url,
            "source_confidence": q.source_confidence,
            "retrieved_at": q.retrieved_at,
        }
        for q in retrieved
    ]

    session = InterviewSession(
        user_id=admin.id,
        job_role=payload.job_role.strip(),
        company=(payload.company or "").strip() or None,
        experience_level=payload.experience_level,
        difficulty=payload.difficulty,
        duration_minutes=15,
        job_description=(payload.job_description or fixture["job_description"]).strip(),
        resume_snapshot_json=fixture["data"],
        question_sources_json=sources,
        is_admin_test=True,
        status=INTERVIEW_ACTIVE,
        started_at=utcnow(),
        last_activity_at=utcnow(),
    )
    db.add(session)
    db.flush()

    t0 = time.perf_counter()
    try:
        q_res = interview_service.generate_questions(
            session.job_role,
            session.company,
            session.experience_level,
            session.difficulty,
            count=1,
            resume_context=session.resume_snapshot_json,
            job_description=session.job_description,
            reference_topics=[s["question"] for s in sources],
        )
    except AIProviderError as exc:
        db.rollback()
        record_ai_usage(
            db,
            user_id=admin.id,
            product="interview_coach",
            operation="admin_test_start",
            provider=settings.AI_PROVIDER,
            model=settings.DEEPSEEK_MODEL,
            latency_ms=int((time.perf_counter() - t0) * 1000),
            status="error",
            error_message=str(exc),
            is_admin_test=True,
        )
        raise ProviderUnavailable(str(exc))

    record_ai_usage(
        db,
        user_id=admin.id,
        product="interview_coach",
        operation="admin_test_start",
        provider=q_res.get("provider", settings.AI_PROVIDER),
        model=q_res["model"],
        prompt_tokens=q_res.get("prompt_tokens", 0),
        completion_tokens=q_res.get("completion_tokens", 0),
        latency_ms=int((time.perf_counter() - t0) * 1000),
        status="fallback" if q_res.get("local_fallback") else "ok",
        is_admin_test=True,
    )

    q = q_res["questions"][0]
    db.add(InterviewTurn(session_id=session.id, seq=1, question=q["question"]))
    session.question_count = 1
    _audit(db, admin, request, "testing.interview_start", "interview_session", session.id)
    db.commit()
    db.refresh(session)

    return {
        "isolated": True,
        "session": {"id": session.id, "job_role": session.job_role, "status": session.status},
        "question": {"seq": 1, **q},
        "retrieved_sources": sources,
        "model": q_res["model"],
        "local_fallback": bool(q_res.get("local_fallback")),
    }


@router.post("/interview/{session_id}/answer")
def test_interview_answer(
    session_id: int,
    payload: InterviewTestAnswer,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    session = db.execute(
        select(InterviewSession).where(
            InterviewSession.id == session_id,
            InterviewSession.is_admin_test.is_(True),
        )
    ).scalar_one_or_none()
    if session is None:
        raise NotFound("Test session not found.")
    current = session.turns[-1] if session.turns else None
    if current is None or current.answer is not None:
        raise ValidationError("No open question in this test session.")

    t0 = time.perf_counter()
    try:
        evaluation = interview_service.evaluate_answer(
            current.question, payload.answer, session.job_role
        )
    except AIProviderError as exc:
        raise ProviderUnavailable(str(exc))

    record_ai_usage(
        db,
        user_id=admin.id,
        product="interview_coach",
        operation="admin_test_eval",
        provider=evaluation.get("provider", settings.AI_PROVIDER),
        model=evaluation["model"],
        prompt_tokens=evaluation.get("prompt_tokens", 0),
        completion_tokens=evaluation.get("completion_tokens", 0),
        latency_ms=int((time.perf_counter() - t0) * 1000),
        status="fallback" if evaluation.get("local_fallback") else "ok",
        is_admin_test=True,
    )

    current.answer = payload.answer.strip()
    current.score = evaluation["score"]
    current.evaluation_json = evaluation
    session.last_activity_at = utcnow()
    db.commit()

    turns = [{"seq": t.seq, "question": t.question, "answer": t.answer} for t in session.turns]
    next_q = None
    try:
        q_res = interview_service.generate_questions(
            session.job_role,
            session.company,
            session.experience_level,
            session.difficulty,
            count=1,
            resume_context=session.resume_snapshot_json,
            job_description=session.job_description,
            previous_turns=turns,
        )
        seq = session.question_count + 1
        q = q_res["questions"][0]
        db.add(InterviewTurn(session_id=session.id, seq=seq, question=q["question"]))
        session.question_count = seq
        db.commit()
        next_q = {"seq": seq, **q}
    except AIProviderError:
        pass

    return {"isolated": True, "evaluation": evaluation, "next_question": next_q}


@router.post("/interview/{session_id}/finish")
def test_interview_finish(
    session_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    session = db.execute(
        select(InterviewSession).where(
            InterviewSession.id == session_id,
            InterviewSession.is_admin_test.is_(True),
        )
    ).scalar_one_or_none()
    if session is None:
        raise NotFound("Test session not found.")

    turns = [
        {"seq": t.seq, "question": t.question, "answer": t.answer, "score": t.score}
        for t in session.turns
    ]
    scored = [t["score"] for t in turns if t["score"] is not None]
    if not scored:
        raise ValidationError("Submit at least one test answer before finishing.")
    avg = round(sum(scored) / len(scored), 1)
    report = interview_service.build_report(session.job_role, turns, avg)
    session.status = INTERVIEW_COMPLETED
    session.ended_at = utcnow()
    session.overall_score = avg
    session.report_json = {"average_score": avg, "questions_answered": len(scored), **report}
    db.commit()
    return {"isolated": True, "session_id": session.id, "report": session.report_json}


@router.get("/interview/{session_id}")
def test_interview_recover(
    session_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> dict:
    """Verify session recovery for test sessions."""
    session = db.execute(
        select(InterviewSession).where(
            InterviewSession.id == session_id,
            InterviewSession.is_admin_test.is_(True),
        )
    ).scalar_one_or_none()
    if session is None:
        raise NotFound("Test session not found.")
    return {
        "isolated": True,
        "session": {"id": session.id, "job_role": session.job_role, "status": session.status},
        "turns": [
            {"seq": t.seq, "question": t.question, "answer": t.answer, "score": t.score}
            for t in session.turns
        ],
        "report": session.report_json,
    }
