"""Resume business logic: summarise, rewrite bullets, ATS scoring, generation.

Quota is validated before a call and consumed only after the model answered,
so a provider outage never costs the customer a generation.
"""
from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field

from app.services.ai import extract_json, get_provider
from app.services.ai.base import AIProviderError
from app.services.ai.cache_service import ai_cache
from app.services.ai.prompt_service import (
    RESUME_SYSTEM,
    ats_prompt,
    bullets_prompt,
    resume_generate_prompt,
    summary_prompt,
)

__all__ = [
    "RESUME_SYSTEM",
    "ats_analysis",
    "compact_resume_for_ai",
    "generate_resume",
    "improve_bullets",
    "improve_summary",
]


class _SummaryOut(BaseModel):
    summary: str = Field(min_length=1, max_length=1500)


class _BulletsOut(BaseModel):
    bullets: List[str] = Field(min_length=1, max_length=25)


class _ExpItemOut(BaseModel):
    title: str = ""
    company: str = ""
    duration: str = ""
    bullets: List[str] = Field(default_factory=list)


class _ProjectItemOut(BaseModel):
    name: str = ""
    bullets: List[str] = Field(default_factory=list)


class _ResumeGenOut(BaseModel):
    summary: str = ""
    skills: List[str] = Field(default_factory=list)
    experience: List[_ExpItemOut] = Field(default_factory=list)
    projects: List[_ProjectItemOut] = Field(default_factory=list)


def compact_resume_for_ai(data: dict) -> dict:
    """Send only essential structured fields to the AI — never raw_text or metadata."""
    if not isinstance(data, dict):
        return {}
    contact = data.get("contact") if isinstance(data.get("contact"), dict) else {}
    return {
        "name": str(contact.get("name") or "")[:120],
        "target_role": str(data.get("target_role") or "")[:160],
        "summary": str(data.get("summary") or "")[:1500],
        "skills": [str(s)[:60] for s in (data.get("skills") or [])[:50]],
        "experience": [
            {
                "title": str(item.get("title") or "")[:160],
                "company": str(item.get("company") or "")[:160],
                "duration": str(item.get("duration") or "")[:80],
                "employment_type": str(item.get("employment_type") or item.get("employmentType") or "")[:40],
                "start_date": str(item.get("start_date") or item.get("startDate") or "")[:40],
                "end_date": str(item.get("end_date") or item.get("endDate") or "")[:40],
                "bullets": [str(b)[:400] for b in (item.get("bullets") or [])[:8]],
            }
            for item in (data.get("experience") or [])[:10]
            if isinstance(item, dict)
        ],
        "projects": [
            {
                "name": str(item.get("name") or item.get("title") or "")[:160],
                "repo_url": str(item.get("repo_url") or item.get("repository") or item.get("repoUrl") or "")[:200],
                "live_url": str(item.get("live_url") or item.get("liveUrl") or item.get("url") or "")[:200],
                "tech_stack": [
                    str(t)[:60]
                    for t in (item.get("technologies") or item.get("tech_stack") or [])[:16]
                    if str(t).strip()
                ],
                "bullets": [
                    str(b)[:400]
                    for b in (
                        item.get("bullets")
                        or item.get("highlights")
                        or item.get("responsibilities")
                        or ([item.get("description")] if item.get("description") else [])
                    )[:6]
                    if str(b).strip()
                ],
            }
            for item in (data.get("projects") or [])[:10]
            if isinstance(item, dict)
        ],
        "education": (data.get("education") or [])[:6],
        "certifications": [str(c)[:160] for c in (data.get("certifications") or [])[:10]],
    }


def _score(value, default: float = 0.0) -> float:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return default
    return max(0.0, min(100.0, round(number, 1)))


def _string_list(value, limit: int = 20) -> list[str]:
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()][:limit]


def improve_summary(resume: dict, target_role: Optional[str]) -> dict:
    provider = get_provider()
    compact = compact_resume_for_ai(resume)
    ckey = ai_cache.make_key("res_summary", provider.name, compact, (target_role or "").strip().lower())
    cached = ai_cache.get(ckey)
    if isinstance(cached, dict):
        return {**cached, "tokens": 0, "prompt_tokens": 0, "completion_tokens": 0, "cached": True}

    result = provider.complete(
        RESUME_SYSTEM,
        summary_prompt(compact, target_role),
        temperature=0.3,
        max_tokens=400,
        json_mode=True,
    )
    data = extract_json(result.text)
    summary = str(data.get("summary") or "").strip()
    if not summary:
        raise AIProviderError("The model did not return a summary. Please retry.")
    validated = _SummaryOut(summary=summary[:1500])
    out = {
        "summary": validated.summary[:1200],
        "tokens": result.total_tokens,
        "prompt_tokens": result.prompt_tokens,
        "completion_tokens": result.completion_tokens,
        "model": result.model,
        "provider": provider.name,
        "local_fallback": bool(result.meta.get("local_fallback")),
        "cached": False,
    }
    ai_cache.set(ckey, out, ttl_seconds=300.0)
    return out


def improve_bullets(bullets: list[str], role: Optional[str]) -> dict:
    cleaned = [str(b).strip() for b in bullets if str(b).strip()][:25]
    if not cleaned:
        raise ValueError("Provide at least one bullet to improve.")
    provider = get_provider()
    ckey = ai_cache.make_key("res_bullets", provider.name, cleaned, (role or "").strip().lower())
    cached = ai_cache.get(ckey)
    if isinstance(cached, dict):
        return {**cached, "tokens": 0, "prompt_tokens": 0, "completion_tokens": 0, "cached": True}

    result = provider.complete(
        RESUME_SYSTEM,
        bullets_prompt(cleaned, role),
        temperature=0.35,
        max_tokens=900,
        json_mode=True,
    )
    data = extract_json(result.text)
    improved = _string_list(data.get("bullets"), limit=25)
    if not improved:
        raise AIProviderError("The model did not return improved bullets. Please retry.")
    validated = _BulletsOut(bullets=improved)
    out = {
        "bullets": validated.bullets,
        "tokens": result.total_tokens,
        "prompt_tokens": result.prompt_tokens,
        "completion_tokens": result.completion_tokens,
        "model": result.model,
        "provider": provider.name,
        "local_fallback": bool(result.meta.get("local_fallback")),
        "cached": False,
    }
    ai_cache.set(ckey, out, ttl_seconds=300.0)
    return out


def ats_analysis(resume: dict, job_description: str) -> dict:
    if not job_description or len(job_description.strip()) < 40:
        raise ValueError("Paste the full job description (at least 40 characters).")

    provider = get_provider()
    compact = compact_resume_for_ai(resume)
    cache_key = ai_cache.make_key("ats", provider.name, compact, job_description.strip())
    cached = ai_cache.get(cache_key)
    if isinstance(cached, dict):
        return {**cached, "tokens": 0, "prompt_tokens": 0, "completion_tokens": 0, "cached": True}

    result = provider.complete(
        RESUME_SYSTEM,
        ats_prompt(compact, job_description),
        temperature=0.2,
        max_tokens=900,
        json_mode=True,
    )
    data = extract_json(result.text)
    sections = data.get("section_scores") if isinstance(data.get("section_scores"), dict) else {}
    matched = _string_list(data.get("matched_keywords"), 40)
    missing = _string_list(data.get("missing_keywords"), 40)
    total_kw = len(matched) + len(missing)
    coverage = round(100.0 * len(matched) / total_kw, 1) if total_kw else None

    out = {
        "score": _score(data.get("score")),
        "matched_keywords": matched,
        "missing_keywords": missing,
        "keyword_coverage_percent": coverage,
        "recommendations": _string_list(data.get("recommendations"), 15),
        "section_scores": {str(k): _score(v) for k, v in sections.items()},
        "disclaimer": (
            "ATS compatibility estimate for guidance only. Different employers configure "
            "ATS filters differently."
        ),
        "tokens": result.total_tokens,
        "prompt_tokens": result.prompt_tokens,
        "completion_tokens": result.completion_tokens,
        "model": result.model,
        "provider": provider.name,
        "local_fallback": bool(result.meta.get("local_fallback")),
        "cached": False,
    }
    ai_cache.set(cache_key, out, ttl_seconds=600.0)
    return out


def generate_resume(payload: dict, job_description: Optional[str] = None) -> dict:
    provider = get_provider()
    compact = compact_resume_for_ai(payload)
    ckey = ai_cache.make_key("res_gen", provider.name, compact, (job_description or "").strip())
    cached = ai_cache.get(ckey)
    if isinstance(cached, dict):
        return {**cached, "tokens": 0, "prompt_tokens": 0, "completion_tokens": 0, "cached": True}

    result = provider.complete(
        RESUME_SYSTEM,
        resume_generate_prompt(compact, job_description),
        temperature=0.35,
        max_tokens=1500,
        json_mode=True,
    )
    data = extract_json(result.text)
    if not data:
        raise AIProviderError("The model returned no resume content. Please retry.")

    experience = data.get("experience") if isinstance(data.get("experience"), list) else []
    projects = data.get("projects") if isinstance(data.get("projects"), list) else []
    validated = _ResumeGenOut(
        summary=str(data.get("summary") or "").strip()[:1500],
        skills=_string_list(data.get("skills"), 60),
        experience=[
            _ExpItemOut(
                title=str(item.get("title") or "").strip()[:160],
                company=str(item.get("company") or "").strip()[:160],
                duration=str(item.get("duration") or "").strip()[:80],
                bullets=_string_list(item.get("bullets"), 10),
            )
            for item in experience[:12]
            if isinstance(item, dict)
        ],
        projects=[
            _ProjectItemOut(
                name=str(item.get("name") or "").strip()[:160],
                bullets=_string_list(item.get("bullets"), 10),
            )
            for item in projects[:12]
            if isinstance(item, dict)
        ],
    )
    out = {
        "summary": validated.summary,
        "skills": validated.skills,
        "experience": [e.model_dump() for e in validated.experience],
        "projects": [p.model_dump() for p in validated.projects],
        "tokens": result.total_tokens,
        "prompt_tokens": result.prompt_tokens,
        "completion_tokens": result.completion_tokens,
        "model": result.model,
        "provider": provider.name,
        "local_fallback": bool(result.meta.get("local_fallback")),
        "cached": False,
    }
    ai_cache.set(ckey, out, ttl_seconds=300.0)
    return out
