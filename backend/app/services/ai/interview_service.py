"""Interview business logic: question generation, answer evaluation, caching, and report."""
from __future__ import annotations

import re
from typing import Optional

from app.core.config import settings
from app.services.ai import extract_json, get_provider, interview_personalization
from app.services.ai.base import AIProviderError
from app.services.ai.cache_service import ai_cache
from app.services.ai.prompt_service import (
    INTERVIEW_SYSTEM,
    compact_profile_summary,
    deep_report_prompt,
    evaluate_and_next_prompt,
    evaluation_prompt,
    questions_prompt,
    report_prompt,
)

__all__ = [
    "RUBRIC_WEIGHTS",
    "build_deep_report",
    "build_report",
    "build_topic_bridge_prefix",
    "evaluate_and_next",
    "evaluate_answer",
    "extract_answer_bridge",
    "generate_questions",
    "readiness_label",
    "score_rubric",
    "six_factor_scores",
    "validate_report_consistency",
]

_TECH_KEYWORDS = (
    "pyspark", "spark", "databricks", "fabric", "onelake", "delta lake", "delta", "lakehouse",
    "warehouse", "medallion", "airflow", "dbt", "kafka", "etl", "elt", "sql", "window function",
    "cte", "indexing", "partition", "partitioning", "sharding", "skew", "shuffle", "broadcast",
    "power bi", "dax", "star schema", "scd", "redis", "cache", "caching", "eviction", "ttl",
    "fastapi", "async", "asyncio", "sqlalchemy", "postgres", "mysql", "transaction", "acid",
    "docker", "kubernetes", "nginx", "ci/cd", "terraform", "aws", "azure", "python", "pandas",
    "fastapi", "rest", "graphql", "microservice", "queue", "retry", "idempotency", "concurrency",
    "deadlock", "latency", "throughput", "monitoring", "logging", "testing", "llm", "rag",
    "embedding", "prompt", "react", "nextjs", "typescript", "migration", "backup",
)


def extract_answer_bridge(
    answer: str,
    role: str,
    *,
    scraped_sources: Optional[list[dict]] = None,
    asked_questions: Optional[set[str]] = None,
) -> tuple[list[str], Optional[dict]]:
    """Extract technical concepts mentioned in an answer and match an unused scraped bank question."""
    low = (answer or "").lower()
    matched_topics = [kw for kw in _TECH_KEYWORDS if kw in low]
    seen_topics: list[str] = []
    for kw in matched_topics:
        if kw not in seen_topics:
            seen_topics.append(kw)
    topics = seen_topics[:4]

    asked_norm = {q.strip().lower() for q in (asked_questions or set()) if q}
    if scraped_sources:
        best_src: Optional[dict] = None
        best_hits = 0
        for src in scraped_sources:
            q_text = str(src.get("question") or "").strip()
            if not q_text or q_text.lower() in asked_norm:
                continue
            hay = f"{q_text} {src.get('focus') or ''}".lower()
            hits = sum(1 for t in topics if t in hay)
            if hits > best_hits:
                best_hits = hits
                best_src = src
        if best_src is not None and best_hits > 0:
            bridge = build_topic_bridge_prefix(answer, role, explicit_topics=topics)
            return topics, {
                "question": f"{bridge}{best_src['question']}".strip(),
                "category": str(best_src.get("category") or "technical"),
                "focus": str(best_src.get("focus") or ", ".join(topics)),
            }

    if topics:
        lead = topics[0]
        return topics, {
            "question": (
                f"You highlighted {lead} in your previous response — how would you design for "
                f"failure recovery, scale bottlenecks, or monitoring specifically around {lead} in a "
                f"{role} production environment?"
            ),
            "category": "system_design",
            "focus": f"{lead} scalability, failure recovery, observability",
        }
    return [], None


def build_topic_bridge_prefix(
    answer: str, role: str, *, explicit_topics: Optional[list[str]] = None
) -> str:
    topics = explicit_topics or [kw for kw in _TECH_KEYWORDS if kw in (answer or "").lower()][:3]
    if topics:
        return f"Building on your point about {topics[0]}: "
    words = [w.strip(",.!?;:") for w in (answer or "").split() if len(w.strip(",.!?;:")) >= 5]
    if words:
        return f"Connecting to what you just shared on {words[0].lower()}: "
    return ""

VALID_CATEGORIES = {"technical", "behavioural", "problem_solving", "system_design"}
_SKIP_PHRASES = {"skip", "pass", "next", "no idea", "i don't know", "i dont know", "dont know", "idk"}

# Six-factor weighted rubric. The maxima must sum to 100 so a perfect answer
# scores exactly 100 and the report's category normalisation stays honest.
RUBRIC_WEIGHTS: dict[str, float] = {
    "technical_correctness": 25.0,
    "relevance": 20.0,
    "communication_clarity": 15.0,
    "problem_solving": 15.0,
    "practical_examples": 15.0,
    "answer_structure": 10.0,
}


def _score(value, default: float = 0.0) -> float:
    try:
        return max(0.0, min(100.0, round(float(value), 1)))
    except (TypeError, ValueError):
        return default


def _clamp(value, maximum: float, default: float = 0.0) -> float:
    """Clamp a rubric sub-score to its own maximum, never to 100."""
    try:
        return round(max(0.0, min(float(maximum), float(value))), 1)
    except (TypeError, ValueError):
        return round(max(0.0, min(float(maximum), float(default))), 1)


def score_rubric(raw: dict | None, *, generous_intro: bool = False) -> dict:
    """Normalise a model's six-factor scores into a strict 0-100 rubric.

    Each sub-score is clamped to its own ceiling, so a model that returns 40/25
    for technical correctness cannot inflate the total. If technical correctness
    and relevance are both negligible the whole answer collapses to zero: an
    evasion must never collect participation points.

    ``generous_intro`` applies the self-introduction rule (question 1 is a
    presentation, not a system-design drill), lifting a clearly-articulated
    intro to a fair baseline.
    """
    data = raw if isinstance(raw, dict) else {}
    # Accept either a flat object or a nested {"scores": {...}} envelope.
    nested = data.get("scores")
    if isinstance(nested, dict):
        data = nested

    technical = _clamp(data.get("technical_correctness", data.get("technical")), 25.0, 15.0)
    relevance = _clamp(data.get("relevance"), 20.0, 12.0)
    clarity = _clamp(data.get("communication_clarity", data.get("communication")), 15.0, 10.0)
    problem_solving = _clamp(data.get("problem_solving"), 15.0, 9.0)
    examples = _clamp(data.get("practical_examples"), 15.0, 9.0)
    structure = _clamp(data.get("answer_structure"), 10.0, 7.0)

    if not generous_intro and technical <= 2.0 and relevance <= 2.0:
        technical = relevance = clarity = problem_solving = examples = structure = 0.0
    elif not generous_intro and technical + relevance <= 5.0:
        technical = relevance = clarity = problem_solving = examples = structure = 0.0
    elif generous_intro:
        technical = max(22.0, technical)
        relevance = max(18.0, relevance)
        clarity = max(13.5, clarity)
        problem_solving = max(12.5, problem_solving)
        examples = max(12.5, examples)
        structure = max(8.5, structure)

    overall = round(
        technical + relevance + clarity + problem_solving + examples + structure, 1
    )
    return {
        "technical_correctness": round(technical, 1),
        "relevance": round(relevance, 1),
        "communication_clarity": round(clarity, 1),
        "problem_solving": round(problem_solving, 1),
        "practical_examples": round(examples, 1),
        "answer_structure": round(structure, 1),
        "overall_score": max(0.0, min(100.0, overall)),
    }


def six_factor_scores(breakdown: dict) -> dict:
    """Rescale a rubric breakdown so each factor reads as a 0-100 percentage.

    The report aggregates category averages; without this rescale a 15/15 in
    problem solving would look far worse than 22/25 in technical correctness.
    """
    source = breakdown if isinstance(breakdown, dict) else {}
    out: dict[str, float] = {}
    for factor, maximum in RUBRIC_WEIGHTS.items():
        raw = source.get(factor, 0.0)
        try:
            value = float(raw)
        except (TypeError, ValueError):
            value = 0.0
        out[factor] = _score((value / maximum) * 100.0 if maximum else 0.0)
    return out


def readiness_label(overall: float) -> str:
    """Map an aggregate score to a plain-language readiness judgement."""
    try:
        value = float(overall)
    except (TypeError, ValueError):
        value = 0.0
    if value >= 85:
        return "Interview ready — strong candidate"
    if value >= 70:
        return "Nearly ready — minor revision needed"
    if value >= 55:
        return "Developing — 2-3 weeks of practice recommended"
    return "Needs foundational preparation"


def _strings(value, limit: int = 10) -> list[str]:
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()][:limit]


def _deterministic_precheck(answer: str) -> Optional[dict]:
    """Return a zero-token evaluation for empty, skipped, or trivial non-answers."""
    cleaned = (answer or "").strip()
    if not cleaned:
        return {
            "score": 0.0,
            "technical": 0.0,
            "communication": 0.0,
            "clarity": 0.0,
            "strengths": [],
            "improvements": ["No answer was recorded. Attempt every question."],
            "ideal_answer": "",
            "tokens": 0,
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "model": "deterministic",
            "provider": "deterministic",
            "local_fallback": True,
            "cached": False,
        }

    lowered = re.sub(r"[.!?,]+$", "", cleaned.lower()).strip()
    words = re.findall(r"[a-z0-9]+", lowered)
    if lowered in _SKIP_PHRASES or len(words) < 3:
        return {
            "score": 8.0,
            "technical": 5.0,
            "communication": 12.0,
            "clarity": 8.0,
            "strengths": [],
            "improvements": [
                "Your answer was too brief or skipped. Explain your approach step-by-step "
                "and cover trade-offs."
            ],
            "ideal_answer": (
                "Outline the core concept, walk through a concrete implementation, "
                "and mention failure handling or metrics."
            ),
            "tokens": 0,
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "model": "deterministic",
            "provider": "deterministic",
            "local_fallback": True,
            "cached": False,
        }
    return None


def _eval_cache_key(
    provider_name: str,
    role: str,
    question: str,
    answer: str,
    *,
    difficulty: str = "",
    company: str = "",
) -> str:
    return ai_cache.make_key(
        "eval",
        provider_name,
        role.strip().lower(),
        (difficulty or "").strip().lower(),
        (company or "").strip().lower(),
        " ".join(question.lower().split())[:300],
        " ".join(answer.lower().split())[:2000],
    )


def _normalize_eval(data: dict, *, tokens: int, prompt_tokens: int, completion_tokens: int, model: str, provider: str, local_fallback: bool, cached: bool = False) -> dict:
    nested_scores = data.get("scores")
    has_rubric = isinstance(nested_scores, dict) or any(f in data for f in RUBRIC_WEIGHTS)
    rubric = score_rubric(data) if has_rubric else None
    score = rubric["overall_score"] if rubric is not None else _score(data.get("score"))
    out = {
        "score": score,
        "technical": _score(data.get("technical"), round((rubric["technical_correctness"] / 25.0) * 100.0, 1) if rubric else score),
        "communication": _score(data.get("communication"), round((rubric["communication_clarity"] / 15.0) * 100.0, 1) if rubric else score),
        "clarity": _score(data.get("clarity"), round((rubric["answer_structure"] / 10.0) * 100.0, 1) if rubric else score),
        "strengths": _strings(data.get("strengths"), 6),
        "improvements": _strings(data.get("improvements"), 6),
        "ideal_answer": str(data.get("ideal_answer") or "").strip()[:1200],
        "tokens": tokens,
        "prompt_tokens": prompt_tokens,
        "completion_tokens": completion_tokens,
        "model": model,
        "provider": provider,
        "local_fallback": local_fallback,
        "cached": cached,
    }
    if rubric is not None:
        out["scores"] = rubric
    return out


def _normalize_question(item: object) -> Optional[dict]:
    if not isinstance(item, dict):
        return None
    text = str(item.get("question") or "").strip()
    if not text:
        return None
    category = str(item.get("category") or "technical").strip().lower()
    return {
        "question": text[:600],
        "category": category if category in VALID_CATEGORIES else "technical",
        "focus": str(item.get("focus") or "").strip()[:400],
    }


def _is_near_duplicate(candidate: str, asked_list: list[str]) -> bool:
    cand_norm = re.sub(r"[^a-z0-9]+", " ", (candidate or "").lower()).strip()
    if not cand_norm:
        return True
    cand_tokens = {w for w in cand_norm.split() if len(w) > 3}
    for prev in asked_list:
        prev_norm = re.sub(r"[^a-z0-9]+", " ", (prev or "").lower()).strip()
        if not prev_norm:
            continue
        if cand_norm == prev_norm:
            return True
        prev_tokens = {w for w in prev_norm.split() if len(w) > 3}
        if cand_tokens and prev_tokens:
            overlap = len(cand_tokens & prev_tokens) / max(1, min(len(cand_tokens), len(prev_tokens)))
            if overlap >= 0.72:
                return True
    return False


def generate_questions(
    role: str,
    company: Optional[str],
    level: str,
    difficulty: str,
    count: int = 6,
    *,
    resume_context: Optional[dict] = None,
    job_description: Optional[str] = None,
    previous_turns: Optional[list[dict]] = None,
    reference_topics: Optional[list[str]] = None,
    rolling_summary: Optional[str] = None,
) -> dict:
    count = max(1, min(int(count), 12))
    provider = get_provider()
    ckey = None
    if not previous_turns:
        ckey = ai_cache.make_key(
            "gen_q",
            provider.name,
            settings.AI_MODEL,
            role.lower(),
            (company or "").lower(),
            level,
            difficulty,
            count,
            compact_profile_summary(resume_context),
        )
        cached = ai_cache.get(ckey)
        if isinstance(cached, dict) and cached.get("questions"):
            return {**cached, "tokens": 0, "prompt_tokens": 0, "completion_tokens": 0, "cached": True}

    result = provider.complete(
        INTERVIEW_SYSTEM,
        questions_prompt(
            role,
            company,
            level,
            difficulty,
            count,
            resume_context=resume_context,
            job_description=job_description,
            previous_turns=previous_turns,
            reference_topics=reference_topics,
            rolling_summary=rolling_summary,
        ),
        temperature=0.68,
        max_tokens=320 if count == 1 else 780,
        json_mode=True,
    )
    data = extract_json(result.text)
    raw = data.get("questions") if isinstance(data.get("questions"), list) else []
    asked_prev = [
        str(t.get("question") or "")
        for t in (previous_turns or [])
        if isinstance(t, dict) and t.get("question")
    ]
    questions = []
    for item in raw:
        q = _normalize_question(item)
        if q is not None and not _is_near_duplicate(q["question"], asked_prev + [x["question"] for x in questions]):
            questions.append(q)
    if not questions:
        questions = [q for q in (_normalize_question(item) for item in raw) if q is not None]
    if not questions:
        raise AIProviderError("The model did not return interview questions. Please retry.")
    out_q = {
        "questions": questions[:count],
        "tokens": result.total_tokens,
        "prompt_tokens": result.prompt_tokens,
        "completion_tokens": result.completion_tokens,
        "model": result.model,
        "provider": provider.name,
        "local_fallback": bool(result.meta.get("local_fallback")),
    }
    if ckey is not None:
        ai_cache.set(ckey, out_q, ttl_seconds=1800.0)
    return out_q


def evaluate_answer(question: str, answer: str, role: str) -> dict:
    pre = _deterministic_precheck(answer)
    if pre is not None:
        return pre

    provider = get_provider()
    ckey = _eval_cache_key(
        provider.name, role, question, answer, difficulty=difficulty, company=company or ""
    )
    cached = ai_cache.get(ckey)
    if isinstance(cached, dict):
        return {
            **cached,
            "tokens": 0,
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "cached": True,
        }

    result = provider.complete(
        INTERVIEW_SYSTEM,
        evaluation_prompt(question, answer, role),
        temperature=0.18,
        max_tokens=450,
        json_mode=True,
    )
    data = extract_json(result.text)
    out = _normalize_eval(
        data,
        tokens=result.total_tokens,
        prompt_tokens=result.prompt_tokens,
        completion_tokens=result.completion_tokens,
        model=result.model,
        provider=provider.name,
        local_fallback=bool(result.meta.get("local_fallback")),
    )
    ai_cache.set(ckey, out, ttl_seconds=600.0)
    return out


def evaluate_and_next(
    *,
    role: str,
    company: Optional[str] = None,
    difficulty: str,
    question: str,
    answer: str,
    resume_context: Optional[dict] = None,
    job_description: Optional[str] = None,
    rolling_summary: str = "",
    asked_topics: Optional[list[str]] = None,
    scraped_sources: Optional[list[dict]] = None,
    need_next: bool = True,
) -> dict:
    """Evaluate answer AND plan next question in a single bounded LLM call."""
    pre = _deterministic_precheck(answer)
    if pre is not None:
        return {
            "evaluation": pre,
            "rolling_summary": rolling_summary,
            "next_question": None,
        }

    provider = get_provider()
    ckey = _eval_cache_key(
        provider.name, role, question, answer, difficulty=difficulty, company=company or ""
    )
    cached = ai_cache.get(ckey)
    if isinstance(cached, dict) and not need_next:
        return {
            "evaluation": {
                **cached,
                "tokens": 0,
                "prompt_tokens": 0,
                "completion_tokens": 0,
                "cached": True,
            },
            "rolling_summary": rolling_summary,
            "next_question": None,
        }

    result = provider.complete(
        INTERVIEW_SYSTEM,
        evaluate_and_next_prompt(
            role=role,
            company=company,
            difficulty=difficulty,
            question=question,
            answer=answer,
            profile_summary=compact_profile_summary(resume_context),
            rolling_summary=rolling_summary,
            asked_topics=asked_topics,
            job_description=job_description,
            need_next=need_next,
        ),
        temperature=0.18,
        max_tokens=480 if need_next else 360,
        json_mode=True,
    )
    data = extract_json(result.text)
    evaluation = _normalize_eval(
        data,
        tokens=result.total_tokens,
        prompt_tokens=result.prompt_tokens,
        completion_tokens=result.completion_tokens,
        model=result.model,
        provider=provider.name,
        local_fallback=bool(result.meta.get("local_fallback")),
    )
    ai_cache.set(ckey, evaluation, ttl_seconds=600.0)
    next_q = _normalize_question(data.get("next_question")) if need_next else None
    if need_next and (next_q is None or bool(result.meta.get("local_fallback"))):
        matched_terms, bridged = extract_answer_bridge(
            answer,
            role,
            scraped_sources=scraped_sources,
            asked_questions=set(asked_topics or []),
        )
        first_term = (
            matched_terms[0]
            if isinstance(matched_terms, list) and matched_terms
            else (matched_terms if isinstance(matched_terms, str) else "")
        )
        salient = first_term or interview_personalization._salient_term(answer, resume_context)
        company_ctx = f"{company} {role}" if company else role
        if bridged is not None:
            q_text = bridged["question"]
            if isinstance(salient, str) and salient and salient.lower() not in q_text.lower():
                q_text = f'Building on what you mentioned about "{salient}", for a {company_ctx} interview: {q_text}'
            next_q = {**bridged, "question": q_text[:600]}
        else:
            # Pick next unused GitHub/role bank question anchored to the user's previous response
            asked_low = {a.strip().lower() for a in (asked_topics or [])}
            unused_src = next(
                (
                    s
                    for s in (scraped_sources or [])
                    if not _is_near_duplicate(str(s.get("question") or "").strip(), list(asked_topics or []))
                ),
                None,
            )
            if unused_src is not None:
                q_text = str(unused_src.get("question") or "").strip()
                if isinstance(salient, str) and salient and salient.lower() not in q_text.lower():
                    q_text = f'Connecting that to your point on "{salient}" — in {company_ctx}, {q_text}'
                next_q = {
                    "question": q_text[:600],
                    "category": str(unused_src.get("category") or "technical"),
                    "focus": str(unused_src.get("focus") or company_ctx)[:200],
                }
            else:
                next_q = {
                    "question": interview_personalization.candidate_followup(
                        role=company_ctx,
                        message=answer,
                        resume=resume_context,
                        turn=len(asked_topics or []) + 1,
                        asked=asked_topics,
                    ),
                    "category": "technical",
                    "focus": f"{company_ctx} follow-up",
                }
    new_summary = str(data.get("rolling_summary") or rolling_summary or "").strip()[:500]
    return {
        "evaluation": evaluation,
        "rolling_summary": new_summary,
        "next_question": next_q,
    }


def build_report(
    role: str,
    turns: list[dict],
    average: float,
    *,
    rolling_summary: Optional[str] = None,
) -> dict:
    turn_lines = "\n".join(
        f"Q{t['seq']}: {t['question'][:140]} | Score: {t.get('score')} | A: {(t.get('answer') or 'none')[:120]}"
        for t in turns[:15]
    )
    compact = (
        f"Progress: {rolling_summary[:450]}\n{turn_lines}"
        if rolling_summary
        else turn_lines
    )
    provider = get_provider()
    result = provider.complete(
        INTERVIEW_SYSTEM,
        report_prompt(role, compact, average),
        temperature=0.3,
        max_tokens=700,
        json_mode=True,
    )
    data = extract_json(result.text)
    return {
        "summary": str(data.get("summary") or "").strip()[:1600],
        "top_strengths": _strings(data.get("top_strengths"), 6),
        "focus_areas": _strings(data.get("focus_areas"), 6),
        "practice_questions": _strings(data.get("practice_questions"), 6),
        "communication": _score(data.get("communication"), average),
        "technical": _score(data.get("technical"), average),
        "confidence": _score(data.get("confidence"), average),
        "tokens": result.total_tokens,
        "prompt_tokens": result.prompt_tokens,
        "completion_tokens": result.completion_tokens,
        "model": result.model,
        "provider": provider.name,
        "local_fallback": bool(result.meta.get("local_fallback")),
    }


def build_deep_report(
    *,
    role: str,
    company: str,
    difficulty: str,
    turns: list[dict],
    average: float,
    rolling_summary: Optional[str] = None,
) -> dict:
    """Build the full post-interview report with per-question reviews.

    Two layers, deliberately:

    1. **Deterministic layer** - aggregate scores, per-facet percentages, the
       readiness label and a per-question review are computed from the stored
       turn data. These are always present and always arithmetically correct,
       even if the provider is down.
    2. **Model layer** - qualitative synthesis (strongest/weakest answers,
       technical gaps, learning plan, five practice questions). On failure it
       degrades to a profile-driven plan instead of raising.

    Args:
        turns: each item shaped
            ``{"seq", "question", "answer", "score", "category",
               "evaluation": <rubric dict|null>, "dialogue": [<turn>]}``
    """
    from app.services.ai.role_profiles import get_role_profile

    reviews: list[dict] = []
    facet_totals: dict[str, float] = {factor: 0.0 for factor in RUBRIC_WEIGHTS}
    facet_counts: dict[str, int] = {factor: 0 for factor in RUBRIC_WEIGHTS}
    scored_total = 0.0
    scored_count = 0

    for index, turn in enumerate(turns or [], start=1):
        seq = int(turn.get("seq") or index)
        answer = str(turn.get("answer") or "").strip()
        evaluation = turn.get("evaluation") if isinstance(turn.get("evaluation"), dict) else {}
        score = turn.get("score")
        if score is None:
            score = evaluation.get("overall_score", evaluation.get("score", 0.0))
        score = _score(score)

        if answer:
            scored_total += score
            scored_count += 1

        breakdown = None
        nested = evaluation.get("scores")
        if isinstance(nested, dict):
            breakdown = nested
        elif any(factor in evaluation for factor in RUBRIC_WEIGHTS):
            breakdown = evaluation
        if breakdown:
            percentages = six_factor_scores(breakdown)
            for factor, value in percentages.items():
                facet_totals[factor] += value
                facet_counts[factor] += 1
        else:
            percentages = {}

        reviews.append(
            {
                "seq": seq,
                "question": str(turn.get("question") or "")[:600],
                "answer": answer[:2000],
                "category": str(turn.get("category") or "technical")[:32],
                "score": score,
                "facets": percentages,
                "strengths": _strings(evaluation.get("strengths"), 4),
                "improvements": _strings(evaluation.get("improvements"), 4),
                "ideal_answer": str(evaluation.get("ideal_answer") or "")[:800],
                "turns": len(turn.get("dialogue") or []),
            }
        )

    overall = round(scored_total / scored_count, 1) if scored_count else _score(average)
    facets = {
        factor: _score(facet_totals[factor] / facet_counts[factor]) if facet_counts[factor] else overall
        for factor in RUBRIC_WEIGHTS
    }
    readiness = readiness_label(overall)
    profile = get_role_profile(role)

    # --- model synthesis (best effort, frugal context & cached) ------------
    transcript_block = "\n\n".join(
        f"Q{review['seq']} [{review['category']}] {review['question'][:120]}\n"
        f"Candidate: {review['answer'][:280] or '(no answer)'}\n"
        f"Score: {review['score']}/100"
        + (f" | Strengths: {'; '.join(review['strengths'][:2])}" if review['strengths'] else "")
        + (f" | Gaps: {'; '.join(review['improvements'][:2])}" if review['improvements'] else "")
        for review in reviews[:10]
    )
    if rolling_summary:
        transcript_block = f"Progress: {rolling_summary[:300]}\n\n{transcript_block}"

    synthesis: dict = {}
    provider_name = "deterministic"
    model_name = "deterministic"
    tokens = prompt_tokens = completion_tokens = 0
    local_fallback = False

    rkey = ai_cache.make_key("deep_rep", settings.AI_MODEL, role.lower(), company.lower(), difficulty, transcript_block)
    cached_rep = ai_cache.get(rkey)
    if isinstance(cached_rep, dict):
        synthesis = cached_rep.get("synthesis") or {}
        model_name = cached_rep.get("model", "cached")
        provider_name = cached_rep.get("provider", "cached")
    else:
        try:
            provider = get_provider()
            provider_name = provider.name
            result = provider.complete(
                INTERVIEW_SYSTEM,
                deep_report_prompt(
                    role=role,
                    company=company,
                    difficulty=difficulty,
                    average=overall,
                    readiness=readiness,
                    transcript_block=transcript_block,
                ),
                temperature=0.25,
                max_tokens=950,
                json_mode=True,
            )
            synthesis = extract_json(result.text)
            model_name = result.model
            tokens = result.total_tokens
            prompt_tokens = result.prompt_tokens
            completion_tokens = result.completion_tokens
            local_fallback = bool(result.meta.get("local_fallback"))
            if synthesis:
                ai_cache.set(rkey, {"synthesis": synthesis, "model": model_name, "provider": provider_name}, ttl_seconds=3600.0)
        except Exception:  # noqa: BLE001 - the report must still render
            synthesis = {}
            local_fallback = True

    practice = _strings(synthesis.get("practice_questions"), 5)
    if not practice:
        practice = [
            f"How would you design {profile['core_pillars'].split(',')[0].strip()} for a "
            f"{role} team at {company}?",
            f"Walk me through handling {profile['crisis_focus']} step by step.",
            f"What breaks first under {profile['scale_focus']}, and how do you measure it?",
            "Describe a trade-off you made that had an unexpected production consequence.",
            f"How would you explain {profile['internals_focus']} to a junior engineer?",
        ]

    unanswered_seqs = [r["seq"] for r in reviews if not r["answer"]]
    evidence_trail = [
        {
            "seq": r["seq"],
            "category": r["category"],
            "question": r["question"][:200],
            "answer_excerpt": r["answer"][:240] if r["answer"] else "(unanswered)",
            "score": r["score"],
        }
        for r in reviews
    ]

    return {
        "summary": str(synthesis.get("summary") or "").strip()[:1600]
        or (
            f"{scored_count} answer(s) scored an average of {overall}/100 for the {role} role "
            f"at {company}. {readiness}."
        ),
        "role": role,
        "company": company,
        "difficulty": difficulty,
        "average_score": overall,
        "questions_answered": scored_count,
        "questions_unanswered": len(unanswered_seqs),
        "unanswered_questions": unanswered_seqs,
        "questions_asked": len(reviews),
        "readiness": readiness,
        "facets": facets,
        "rubric_weights": dict(RUBRIC_WEIGHTS),
        "question_reviews": reviews,
        "evidence_trail": evidence_trail,
        # Qualitative blocks, always shaped, sometimes profile-driven.
        "top_strengths": _strings(synthesis.get("what_they_did_well"), 6)
        or _strings(synthesis.get("strongest_answers"), 6),
        "focus_areas": _strings(synthesis.get("areas_to_improve"), 6)
        or _strings(synthesis.get("technical_gaps"), 6),
        "practice_questions": practice,
        "technical_gaps": _strings(synthesis.get("technical_gaps"), 8),
        "repeated_mistakes": _strings(synthesis.get("repeated_mistakes"), 6),
        "communication_weaknesses": _strings(synthesis.get("communication_weaknesses"), 6),
        "resume_relevance": str(synthesis.get("resume_relevance") or "").strip()[:800],
        "learning_recommendations": _strings(synthesis.get("learning_recommendations"), 8),
        "topics_to_revise": _strings(synthesis.get("topics_to_revise"), 8),
        "how_to_prepare": str(synthesis.get("how_to_prepare") or "").strip()[:800],
        "tokens": tokens,
        "prompt_tokens": prompt_tokens,
        "completion_tokens": completion_tokens,
        "model": model_name,
        "provider": provider_name,
        "local_fallback": local_fallback,
    }



def validate_report_consistency(report: dict, turns: list[dict]) -> dict:
    """Verify report totals, unanswered tracking, and arithmetic match the real transcript."""
    issues: list[str] = []
    reviews = report.get("question_reviews") or []
    if len(reviews) != len(turns):
        issues.append(f"Question count mismatch: report={len(reviews)} turns={len(turns)}")

    expected_answered = 0
    expected_sum = 0.0
    for t in turns:
        ans = str(t.get("answer") or "").strip()
        sc = float(t.get("score") or 0.0)
        if ans:
            expected_answered += 1
            expected_sum += sc

    if int(report.get("questions_answered") or 0) != expected_answered:
        issues.append(
            f"Answered count mismatch: report={report.get('questions_answered')} expected={expected_answered}"
        )

    expected_avg = round(expected_sum / expected_answered, 1) if expected_answered else float(report.get("average_score") or 0.0)
    if expected_answered and abs(float(report.get("average_score") or 0.0) - expected_avg) > 0.2:
        issues.append(
            f"Average score mismatch: report={report.get('average_score')} expected={expected_avg}"
        )

    expected_unanswered = len(turns) - expected_answered
    if int(report.get("questions_unanswered") or 0) != expected_unanswered:
        issues.append(
            f"Unanswered count mismatch: report={report.get('questions_unanswered')} expected={expected_unanswered}"
        )

    return {"valid": len(issues) == 0, "issues": issues}
