"""Interview business logic: question generation, answer evaluation, caching, and report."""
from __future__ import annotations

import re
from typing import Optional

from app.services.ai import extract_json, get_provider
from app.services.ai.base import AIProviderError
from app.services.ai.cache_service import ai_cache
from app.services.ai.prompt_service import (
    INTERVIEW_SYSTEM,
    compact_profile_summary,
    evaluate_and_next_prompt,
    evaluation_prompt,
    questions_prompt,
    report_prompt,
)

__all__ = [
    "build_report",
    "evaluate_and_next",
    "evaluate_answer",
    "generate_questions",
]

VALID_CATEGORIES = {"technical", "behavioural", "problem_solving", "system_design"}
_SKIP_PHRASES = {"skip", "pass", "next", "no idea", "i don't know", "i dont know", "dont know", "idk"}


def _score(value, default: float = 0.0) -> float:
    try:
        return max(0.0, min(100.0, round(float(value), 1)))
    except (TypeError, ValueError):
        return default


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


def _eval_cache_key(provider_name: str, role: str, question: str, answer: str) -> str:
    return ai_cache.make_key(
        "eval",
        provider_name,
        role.strip().lower(),
        " ".join(question.lower().split())[:300],
        " ".join(answer.lower().split())[:2000],
    )


def _normalize_eval(data: dict, *, tokens: int, prompt_tokens: int, completion_tokens: int, model: str, provider: str, local_fallback: bool, cached: bool = False) -> dict:
    score = _score(data.get("score"))
    return {
        "score": score,
        "technical": _score(data.get("technical"), score),
        "communication": _score(data.get("communication"), score),
        "clarity": _score(data.get("clarity"), score),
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
        temperature=0.5,
        max_tokens=360 if count == 1 else 950,
        json_mode=True,
    )
    data = extract_json(result.text)
    raw = data.get("questions") if isinstance(data.get("questions"), list) else []
    questions = [q for q in (_normalize_question(item) for item in raw) if q is not None]
    if not questions:
        raise AIProviderError("The model did not return interview questions. Please retry.")
    return {
        "questions": questions[:count],
        "tokens": result.total_tokens,
        "prompt_tokens": result.prompt_tokens,
        "completion_tokens": result.completion_tokens,
        "model": result.model,
        "provider": provider.name,
        "local_fallback": bool(result.meta.get("local_fallback")),
    }


def evaluate_answer(question: str, answer: str, role: str) -> dict:
    pre = _deterministic_precheck(answer)
    if pre is not None:
        return pre

    provider = get_provider()
    ckey = _eval_cache_key(provider.name, role, question, answer)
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
        temperature=0.2,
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
    difficulty: str,
    question: str,
    answer: str,
    resume_context: Optional[dict] = None,
    job_description: Optional[str] = None,
    rolling_summary: str = "",
    asked_topics: Optional[list[str]] = None,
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
    ckey = _eval_cache_key(provider.name, role, question, answer)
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
            difficulty=difficulty,
            question=question,
            answer=answer,
            profile_summary=compact_profile_summary(resume_context),
            rolling_summary=rolling_summary,
            asked_topics=asked_topics,
            job_description=job_description,
            need_next=need_next,
        ),
        temperature=0.25,
        max_tokens=580 if need_next else 420,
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
