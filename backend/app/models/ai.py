"""AI product models: resume documents and interview sessions."""
from __future__ import annotations

from datetime import datetime
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base, utcnow

RESUME_DRAFT = "draft"
RESUME_COMPLETED = "completed"

INTERVIEW_ACTIVE = "active"
INTERVIEW_COMPLETED = "completed"
INTERVIEW_ABANDONED = "abandoned"


class ResumeDocument(Base):
    """One resume owned by one user. Rendering happens client-side, so the
    server stores the structured JSON rather than a rendered file."""

    __tablename__ = "resume_documents"
    __table_args__ = (Index("ix_resume_owner", "user_id", "updated_at"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(160), default="Untitled resume", nullable=False)
    template_id: Mapped[Optional[str]] = mapped_column(String(80))
    target_role: Mapped[Optional[str]] = mapped_column(String(160))
    data_json: Mapped[Optional[dict]] = mapped_column(JSON)
    ats_score: Mapped[Optional[float]] = mapped_column(Float)
    jd_match_score: Mapped[Optional[float]] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(16), default=RESUME_DRAFT, nullable=False)
    generated_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=utcnow, onupdate=utcnow, nullable=False
    )


class InterviewSession(Base):
    """Minute-metered mock interview."""

    __tablename__ = "interview_sessions"
    __table_args__ = (
        Index("ix_interview_owner", "user_id", "started_at"),
        Index("ix_interview_user_status", "user_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    job_role: Mapped[str] = mapped_column(String(160), nullable=False)
    company: Mapped[Optional[str]] = mapped_column(String(120))
    experience_level: Mapped[str] = mapped_column(String(32), default="mid", nullable=False)
    difficulty: Mapped[str] = mapped_column(String(16), default="medium", nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    resume_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("resume_documents.id", ondelete="SET NULL")
    )
    template_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("interview_templates.id", ondelete="SET NULL")
    )
    job_description: Mapped[Optional[str]] = mapped_column(Text)
    resume_snapshot_json: Mapped[Optional[dict]] = mapped_column(JSON)
    question_sources_json: Mapped[Optional[list]] = mapped_column(JSON)
    context_summary: Mapped[Optional[str]] = mapped_column(Text)
    competency_scores_json: Mapped[Optional[dict]] = mapped_column(JSON)
    billing_meta_json: Mapped[Optional[dict]] = mapped_column(JSON)
    is_admin_test: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    status: Mapped[str] = mapped_column(String(16), default=INTERVIEW_ACTIVE, nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    last_activity_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime)

    question_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    minutes_billed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    overall_score: Mapped[Optional[float]] = mapped_column(Float)
    report_json: Mapped[Optional[dict]] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    turns: Mapped[list["InterviewTurn"]] = relationship(
        back_populates="session", cascade="all, delete-orphan", order_by="InterviewTurn.seq"
    )


class InterviewTurn(Base):
    __tablename__ = "interview_turns"
    __table_args__ = (UniqueConstraint("session_id", "seq", name="uq_turn_seq"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    session_id: Mapped[int] = mapped_column(
        ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False
    )
    seq: Mapped[int] = mapped_column(Integer, nullable=False)
    question: Mapped[str] = mapped_column(Text, nullable=False)
    answer: Mapped[Optional[str]] = mapped_column(Text)
    score: Mapped[Optional[float]] = mapped_column(Float)
    evaluation_json: Mapped[Optional[dict]] = mapped_column(JSON)
    # --- conversational interviewer state -------------------------------
    # `dialogue_json` keeps the multi-turn transcript for this question so the
    # interviewer can probe ("earlier you mentioned...") and so the deep report
    # can quote the candidate verbatim. Shape:
    #   [{"role": "interviewer"|"candidate", "text": "...", "at": "ISO8601"}]
    dialogue_json: Mapped[Optional[list]] = mapped_column(JSON)
    # How many candidate turns this question has absorbed. Drives the
    # probe/advance/expire ladder and the hint escalation index.
    turn_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    # Which competency bucket the question targets, from the roadmap.
    category: Mapped[Optional[str]] = mapped_column(String(32))
    # 'probe_deeper' | 'hint_and_nudge' | 'satisfied_transition' | 'expired'
    last_intent: Mapped[Optional[str]] = mapped_column(String(32))
    # Set when the candidate asked for a hint, so we never score a hint turn.
    hint_used: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)

    session: Mapped[InterviewSession] = relationship(back_populates="turns")


class AIUsageLog(Base):
    """Telemetry for every AI request: tokens, latency, failures, and approx cost."""

    __tablename__ = "ai_usage_logs"
    __table_args__ = (
        Index("ix_ai_log_created", "created_at"),
        Index("ix_ai_log_status", "status", "created_at"),
        Index("ix_ai_log_product_created", "product", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    product: Mapped[str] = mapped_column(String(32), nullable=False)
    operation: Mapped[str] = mapped_column(String(48), nullable=False)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)
    model: Mapped[str] = mapped_column(String(64), nullable=False)
    prompt_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    completion_tokens: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    estimated_cost_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    status: Mapped[str] = mapped_column(String(16), default="ok", nullable=False)
    error_message: Mapped[Optional[str]] = mapped_column(String(255))
    is_admin_test: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)


class InterviewQuestionBank(Base):
    """Curated & cached interview question metadata (no copyrighted bulk dumps)."""

    __tablename__ = "interview_question_bank"
    __table_args__ = (Index("ix_qbank_role_diff", "role_slug", "difficulty"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    role_slug: Mapped[str] = mapped_column(String(80), nullable=False)
    role_title: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(32), default="technical", nullable=False)
    difficulty: Mapped[str] = mapped_column(String(16), default="medium", nullable=False)
    company: Mapped[Optional[str]] = mapped_column(String(120))
    question: Mapped[str] = mapped_column(Text, nullable=False)
    focus: Mapped[Optional[str]] = mapped_column(String(400))
    summary: Mapped[Optional[str]] = mapped_column(String(500))
    source_url: Mapped[Optional[str]] = mapped_column(String(500))
    source_confidence: Mapped[float] = mapped_column(Float, default=0.85, nullable=False)
    retrieved_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, nullable=False)
