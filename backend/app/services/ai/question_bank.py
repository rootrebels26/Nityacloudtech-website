"""Responsible interview question discovery and curated question bank.

Design rules:
* Never bypass logins, CAPTCHAs, paywalls, or anti-bot restrictions.
* Never scrape copyrighted bulk question dumps.
* Store only concise factual summaries, source URLs, retrieval dates, and
  categories/confidence metadata.
* Provider-neutral retrieval interface with a curated local bank so the
  Interview Coach works reliably even offline or without search API keys.
"""
from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import List, Optional, Protocol

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.ai import InterviewQuestionBank


@dataclass
class RetrievedQuestion:
    question: str
    category: str
    difficulty: str
    role: str
    company: Optional[str]
    focus: str
    summary: str
    source_url: str
    source_confidence: float
    retrieved_at: str


class QuestionRetriever(Protocol):
    name: str

    def retrieve(
        self,
        *,
        role: str,
        difficulty: str = "medium",
        company: Optional[str] = None,
        limit: int = 4,
    ) -> List[RetrievedQuestion]: ...


CURATED_BANK = [
    {
        "role_slug": "data-engineer",
        "role_title": "Data Engineer",
        "category": "technical",
        "difficulty": "easy",
        "company": None,
        "question": "Explain the difference between Bronze, Silver, and Gold layers in a Medallion Lakehouse architecture.",
        "focus": "Raw ingestion, schema enforcement/deduplication, and business-ready aggregations",
        "summary": "Core lakehouse data modelling pattern used in Microsoft Fabric and Databricks.",
        "source_url": "https://learn.microsoft.com/en-us/azure/databricks/lakehouse/medallion",
        "source_confidence": 0.95,
    },
    {
        "role_slug": "data-engineer",
        "role_title": "Data Engineer",
        "category": "technical",
        "difficulty": "medium",
        "company": None,
        "question": "How do you implement idempotent incremental ingestion for a daily pipeline that may be re-run after failures?",
        "focus": "Watermarks, merge/upsert on Delta tables, partitioning, and deduplication",
        "summary": "Standard data engineering reliability pattern for batch pipelines.",
        "source_url": "https://learn.microsoft.com/en-us/fabric/data-engineering/lakehouse-overview",
        "source_confidence": 0.92,
    },
    {
        "role_slug": "data-engineer",
        "role_title": "Data Engineer",
        "category": "system_design",
        "difficulty": "hard",
        "company": None,
        "question": "A Spark transformation job slowed from 12 minutes to 2 hours as data grew 4x. Walk through how you diagnose and fix skew and shuffle bottlenecks.",
        "focus": "Spark UI stages, skewed joins, broadcast/AQE, partitioning, Z-order/V-Order",
        "summary": "Performance diagnostics for distributed Spark workloads.",
        "source_url": "https://spark.apache.org/docs/latest/sql-performance-tuning.html",
        "source_confidence": 0.92,
    },
    {
        "role_slug": "microsoft-fabric",
        "role_title": "Microsoft Fabric Data Engineer",
        "category": "technical",
        "difficulty": "medium",
        "company": "Microsoft Ecosystem",
        "question": "Compare Dataflows Gen2, Copy Activity in Pipelines, and Spark Notebooks in Microsoft Fabric. When do you choose each?",
        "focus": "Low-code transformations vs high-throughput copy vs code-first Spark engineering",
        "summary": "Official Fabric ingestion tool selection guidelines.",
        "source_url": "https://learn.microsoft.com/en-us/fabric/data-factory/data-factory-overview",
        "source_confidence": 0.95,
    },
    {
        "role_slug": "data-analyst",
        "role_title": "Data Analyst / Power BI",
        "category": "technical",
        "difficulty": "easy",
        "company": None,
        "question": "In Power BI, what is the difference between a calculated column and a DAX measure, and how does filter context affect them?",
        "focus": "Row context vs filter context, memory footprint, and dynamic aggregation",
        "summary": "Foundational Power BI data modelling and DAX concept.",
        "source_url": "https://learn.microsoft.com/en-us/power-bi/transform-model/desktop-measures",
        "source_confidence": 0.95,
    },
    {
        "role_slug": "data-analyst",
        "role_title": "Data Analyst / Power BI",
        "category": "problem_solving",
        "difficulty": "medium",
        "company": None,
        "question": "Write or explain a SQL approach to find the top 3 customers by revenue in each region while handling ties.",
        "focus": "Window functions (DENSE_RANK vs ROW_NUMBER), CTEs, and aggregation",
        "summary": "Analytical SQL ranking pattern.",
        "source_url": "https://www.postgresql.org/docs/current/tutorial-window.html",
        "source_confidence": 0.94,
    },
    {
        "role_slug": "python-backend",
        "role_title": "Python Backend Engineer",
        "category": "technical",
        "difficulty": "medium",
        "company": None,
        "question": "In FastAPI, when should a route be async def vs def, and what happens if you run blocking I/O inside an async route?",
        "focus": "Event loop blocking, threadpool execution, async drivers vs sync SQLAlchemy",
        "summary": "FastAPI concurrency model and event-loop safety.",
        "source_url": "https://fastapi.tiangolo.com/async/",
        "source_confidence": 0.95,
    },
    {
        "role_slug": "cloud-devops",
        "role_title": "Cloud / DevOps Engineer",
        "category": "system_design",
        "difficulty": "medium",
        "company": None,
        "question": "How do you design zero-downtime database migrations and rollbacks for a web service running behind Nginx?",
        "focus": "Expand-and-contract additive migrations, health probes, backups, and rollback safety",
        "summary": "Production release reliability practices.",
        "source_url": "https://12factor.net/",
        "source_confidence": 0.9,
    },
    {
        "role_slug": "ai-ml",
        "role_title": "AI / ML Engineer",
        "category": "technical",
        "difficulty": "medium",
        "company": None,
        "question": "How do you validate structured JSON outputs from an LLM in production and handle timeouts or malformed responses safely?",
        "focus": "Schema validation, defensive parsing, retries with backoff, and fallback UX",
        "summary": "Production LLM integration reliability.",
        "source_url": "https://docs.pydantic.dev/latest/",
        "source_confidence": 0.9,
    },
    {
        "role_slug": "microsoft-fabric",
        "role_title": "Microsoft Fabric Data Engineer",
        "category": "technical",
        "difficulty": "easy",
        "company": "Microsoft Ecosystem",
        "question": "What is OneLake in Microsoft Fabric, and how do Shortcuts help avoid duplicating source data across workspaces?",
        "focus": "Logical unified storage over ADLS Gen2, zero-copy cross-cloud shortcuts, and Delta Parquet format",
        "summary": "Core OneLake storage virtualization concept in Microsoft Fabric.",
        "source_url": "https://learn.microsoft.com/en-us/fabric/onelake/onelake-overview",
        "source_confidence": 0.95,
    },
    {
        "role_slug": "microsoft-fabric",
        "role_title": "Microsoft Fabric Data Engineer",
        "category": "system_design",
        "difficulty": "hard",
        "company": "Microsoft Ecosystem",
        "question": "How would you design incremental near-real-time ingestion into Fabric Lakehouse using Eventstream or KQL Database while keeping Direct Lake Power BI queries fast?",
        "focus": "Eventstream vs Eventhouse, V-Order optimization, small-file compaction, and Direct Lake framing",
        "summary": "End-to-end real-time intelligence and Direct Lake performance tuning.",
        "source_url": "https://learn.microsoft.com/en-us/fabric/get-started/direct-lake-overview",
        "source_confidence": 0.93,
    },
    {
        "role_slug": "data-analyst",
        "role_title": "Data Analyst / Power BI",
        "category": "problem_solving",
        "difficulty": "hard",
        "company": None,
        "question": "A Power BI report page takes 18 seconds to load after opening. Walk through how you profile visuals, fix DAX bottlenecks, and optimize the star schema.",
        "focus": "Performance Analyzer, DAX Studio VertiPaq cardinality, bi-directional filter removal, and aggregations",
        "summary": "Power BI semantic model performance diagnostics.",
        "source_url": "https://learn.microsoft.com/en-us/power-bi/guidance/power-bi-optimization",
        "source_confidence": 0.94,
    },
    {
        "role_slug": "python-backend",
        "role_title": "Python Backend Engineer",
        "category": "technical",
        "difficulty": "easy",
        "company": None,
        "question": "Explain how SQLite/MySQL connection pooling works in SQLAlchemy, and why holding DB connections open during external HTTP calls causes cascading timeouts.",
        "focus": "Pool size/overflow, session lifecycle, releasing connections before network I/O",
        "summary": "Relational connection pooling and API throughput hygiene.",
        "source_url": "https://docs.sqlalchemy.org/en/20/core/pooling.html",
        "source_confidence": 0.94,
    },
    {
        "role_slug": "cloud-devops",
        "role_title": "Cloud / DevOps Engineer",
        "category": "technical",
        "difficulty": "hard",
        "company": None,
        "question": "How do you investigate a production service showing elevated 502 Bad Gateway errors behind an Nginx reverse proxy?",
        "focus": "Nginx error logs, upstream keepalive/timeouts, worker exhaustion, memory/OOM, health probes",
        "summary": "Production incident triage across reverse proxy and app workers.",
        "source_url": "https://nginx.org/en/docs/http/ngx_http_upstream_module.html",
        "source_confidence": 0.91,
    },
    {
        "role_slug": "ai-ml",
        "role_title": "AI / ML Engineer",
        "category": "system_design",
        "difficulty": "hard",
        "company": None,
        "question": "How would you architect a high-volume LLM application to minimize per-request token cost and latency without hurting output quality?",
        "focus": "Semantic/exact caching, compact context summaries, deterministic pre-checks, max_tokens caps, model routing",
        "summary": "LLM cost optimization and latency architecture.",
        "source_url": "https://platform.openai.com/docs/guides/prompt-engineering",
        "source_confidence": 0.9,
    },
    {
        "role_slug": "general",
        "role_title": "Software & Cloud Engineering",
        "category": "behavioural",
        "difficulty": "medium",
        "company": None,
        "question": "Describe a production bug or performance issue you investigated end-to-end. How did you isolate the root cause and prevent recurrence?",
        "focus": "STAR framing, observability/logs, root-cause fix, and automated tests",
        "summary": "Structured engineering ownership and debugging mindset.",
        "source_url": "https://sre.google/sre-book/postmortem-culture/",
        "source_confidence": 0.9,
    },
    {
        "role_slug": "general",
        "role_title": "Software & Cloud Engineering",
        "category": "behavioural",
        "difficulty": "easy",
        "company": None,
        "question": "Tell me about a challenging project you delivered recently. What trade-offs did you make under time constraints?",
        "focus": "Prioritization, stakeholder communication, pragmatic scope trade-offs, outcomes",
        "summary": "Project execution and engineering judgment.",
        "source_url": "https://sre.google/sre-book/service-best-practices/",
        "source_confidence": 0.89,
    },
]


def _slugify(role: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (role or "").lower()).strip("-") or "general"


def ensure_question_bank_seeded(db: Session) -> None:
    existing = set(db.execute(select(InterviewQuestionBank.question)).scalars().all())
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    added = False
    for item in CURATED_BANK:
        if item["question"] in existing:
            continue
        db.add(
            InterviewQuestionBank(
                role_slug=item["role_slug"],
                role_title=item["role_title"],
                category=item["category"],
                difficulty=item["difficulty"],
                company=item["company"],
                question=item["question"],
                focus=item["focus"],
                summary=item["summary"],
                source_url=item["source_url"],
                source_confidence=item["source_confidence"],
                retrieved_at=now,
                is_active=True,
            )
        )
        added = True
    if added:
        db.commit()


class LocalQuestionBankRetriever:
    """Queries the local curated & cached question bank in SQLAlchemy."""

    name = "curated_question_bank"

    def __init__(self, db: Session) -> None:
        self.db = db

    def retrieve(
        self,
        *,
        role: str,
        difficulty: str = "medium",
        company: Optional[str] = None,
        limit: int = 4,
    ) -> List[RetrievedQuestion]:
        ensure_question_bank_seeded(self.db)
        rows = self.db.execute(
            select(InterviewQuestionBank).where(InterviewQuestionBank.is_active.is_(True))
        ).scalars().all()

        role_tokens = set(_slugify(role).split("-"))
        scored = []
        for row in rows:
            score = 0
            row_tokens = set(row.role_slug.split("-")) | set(_slugify(row.role_title).split("-"))
            score += len(role_tokens & row_tokens) * 10
            if row.difficulty == difficulty:
                score += 4
            if company and row.company and company.lower() in row.company.lower():
                score += 6
            if row.role_slug == "general":
                score += 1
            scored.append((score, row))

        scored.sort(key=lambda pair: (pair[0], pair[1].source_confidence), reverse=True)
        out: List[RetrievedQuestion] = []
        for _, row in scored[:limit]:
            out.append(
                RetrievedQuestion(
                    question=row.question,
                    category=row.category,
                    difficulty=row.difficulty,
                    role=row.role_title,
                    company=row.company,
                    focus=row.focus or "",
                    summary=row.summary or "",
                    source_url=row.source_url or "curated://nitya-cloudtech",
                    source_confidence=row.source_confidence,
                    retrieved_at=row.retrieved_at.isoformat() + "Z",
                )
            )
        return out
