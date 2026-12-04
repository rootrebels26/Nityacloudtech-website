"""Prompt construction, isolated from providers and business rules."""
from __future__ import annotations

from app.services.ai.base import truncate

RESUME_SYSTEM = (
    "You are a senior technical recruiter and resume writer for the Indian IT market. "
    "You never invent employers, degrees, dates, metrics or skills that are not present "
    "in the candidate's data. You write concise, factual, achievement-oriented English. "
    "Always reply with a single valid JSON object and nothing else."
)

INTERVIEW_SYSTEM = (
    "You are a strict but fair technical interviewer for the Indian IT industry. "
    "You ask realistic questions calibrated to the stated role, company and seniority. "
    "You evaluate answers honestly: an empty or irrelevant answer scores near zero. "
    "Always reply with a single valid JSON object and nothing else."
)


def summary_prompt(resume: dict, target_role: str | None) -> str:
    return (
        f"Target role: {target_role or 'not specified'}\n"
        f"Candidate data:\n{truncate(resume)}\n\n"
        'Return {"summary": "<3-4 sentence professional summary, max 90 words>"}'
    )


def bullets_prompt(bullets: list[str], role: str | None) -> str:
    return (
        f"Target role: {role or 'not specified'}\n"
        f"Bullets:\n{truncate(bullets)}\n\n"
        'Rewrite each bullet in STAR style with a strong verb and a measurable outcome '
        'only where the data already implies one. '
        'Return {"bullets": ["...", "..."]} with the same number of items.'
    )


def ats_prompt(resume: dict, job_description: str) -> str:
    return (
        f"Resume:\n{truncate(resume)}\n\n"
        f"Job description:\n{truncate(job_description, 6000)}\n\n"
        "Score how well this resume would pass an applicant tracking system for this job. "
        'Return {"score": <0-100>, "matched_keywords": ["..."], '
        '"missing_keywords": ["..."], "recommendations": ["..."], '
        '"section_scores": {"summary": <0-100>, "skills": <0-100>, "experience": <0-100>, '
        '"education": <0-100>}}. Use only keywords that literally appear in the job description.'
    )


def resume_generate_prompt(payload: dict, job_description: str | None) -> str:
    return (
        f"Candidate input:\n{truncate(payload)}\n\n"
        f"Job description (optional):\n{truncate(job_description or '', 4000)}\n\n"
        "Produce an improved, ATS-friendly resume built ONLY from the supplied facts. "
        'Return {"summary": "...", "skills": ["..."], "experience": [{"title": "...", '
        '"company": "...", "bullets": ["..."]}], "projects": [{"name": "...", '
        '"bullets": ["..."]}]} and omit any key you have no facts for.'
    )


def compact_profile_summary(resume: dict | None) -> str:
    """Distill resume context into a 1-2 line token-frugal string (<=350 chars)."""
    if not isinstance(resume, dict) or not resume:
        return ""
    skills = [str(s).strip() for s in (resume.get("skills") or [])[:12] if str(s).strip()]
    items = (resume.get("experience") or [])[:2] + (resume.get("projects") or [])[:2]
    highlights = []
    for item in items:
        if not isinstance(item, dict):
            continue
        label = str(item.get("title") or item.get("name") or "").strip()
        if label:
            bullets = "; ".join(str(b)[:90] for b in (item.get("bullets") or [])[:1])
            highlights.append(f"{label} ({bullets})" if bullets else label)
    parts = []
    if skills:
        parts.append(f"Skills: {', '.join(skills)}")
    if highlights:
        parts.append(f"Work: {' | '.join(highlights)}")
    return truncate("; ".join(parts), 350)


def questions_prompt(
    role: str,
    company: str | None,
    level: str,
    difficulty: str,
    count: int,
    *,
    resume_context: dict | None = None,
    job_description: str | None = None,
    previous_turns: list[dict] | None = None,
    reference_topics: list[str] | None = None,
    rolling_summary: str | None = None,
) -> str:
    parts = [
        f"Role: {role} | Company: {company or 'product company'} | Level: {level} | Diff: {difficulty}"
    ]
    if resume_context:
        summary = compact_profile_summary(resume_context)
        if summary:
            parts.append(f"Profile: {summary}")
    if job_description:
        parts.append(f"JD: {truncate(job_description, 900)}")
    if rolling_summary:
        parts.append(f"Progress summary: {truncate(rolling_summary, 400)}")
    if reference_topics:
        parts.append(f"Bank hints: {truncate('; '.join(reference_topics[:3]), 500)}")
    if previous_turns:
        last = previous_turns[-1]
        parts.append(f"Last Q: {truncate(last.get('question') or '', 220)}")
        parts.append(f"Last A: {truncate(last.get('answer') or '', 350)}")
        asked = [str(t.get("question") or "")[:70] for t in previous_turns[-6:]]
        parts.append(f"Asked (no repeat): {' | '.join(asked)}")

    parts.append(
        f"Write {count} interview questions anchored to profile/JD/last answer. "
        'Return {"questions": [{"question": "...", "category": "technical|behavioural|'
        'problem_solving|system_design", "focus": "<key points>"}]}'
    )
    return "\n".join(parts)


def evaluation_prompt(question: str, answer: str, role: str) -> str:
    return (
        f"Role: {role}\nQuestion: {truncate(question, 400)}\nCandidate answer: {truncate(answer, 3000)}\n\n"
        "Score the answer honestly (empty/off-topic/idk < 20). "
        'Return {"score": <0-100>, "technical": <0-100>, "communication": <0-100>, '
        '"clarity": <0-100>, "strengths": ["..."], "improvements": ["..."], '
        '"ideal_answer": "<2 concise sentences>"}'
    )


def evaluate_and_next_prompt(
    *,
    role: str,
    difficulty: str,
    question: str,
    answer: str,
    profile_summary: str = "",
    rolling_summary: str = "",
    asked_topics: list[str] | None = None,
    job_description: str | None = None,
    need_next: bool = True,
) -> str:
    """Single-turn combined evaluation + compact rolling summary + optional follow-up."""
    parts = [
        f"Role: {role} | Difficulty: {difficulty}",
        f"Question: {truncate(question, 350)}",
        f"Candidate answer: {truncate(answer, 2400)}",
    ]
    if profile_summary:
        parts.append(f"Profile: {truncate(profile_summary, 300)}")
    if job_description:
        parts.append(f"JD: {truncate(job_description, 500)}")
    if rolling_summary:
        parts.append(f"Prior summary: {truncate(rolling_summary, 350)}")
    if asked_topics:
        parts.append(f"Already asked: {' | '.join(t[:60] for t in asked_topics[-6:])}")

    next_spec = (
        ', "next_question": {"question": "<1 adaptive follow-up not repeating asked>", '
        '"category": "technical|behavioural|problem_solving|system_design", '
        '"focus": "<key points>"}'
        if need_next
        else ', "next_question": null'
    )
    parts.append(
        "Score the answer honestly (empty/off-topic/idk < 20) and update a concise 2-sentence rolling_summary. "
        'Return JSON: {"score": <0-100>, "technical": <0-100>, "communication": <0-100>, '
        '"clarity": <0-100>, "strengths": ["..."], "improvements": ["..."], '
        '"ideal_answer": "<2 concise sentences>", "rolling_summary": "<max 300 chars>"'
        + next_spec
        + "}"
    )
    return "\n".join(parts)


def report_prompt(role: str, transcript_summary: str, average: float) -> str:
    return (
        f"Role: {role}\nAverage answer score: {average:.1f}\n"
        f"Compact interview summary:\n{truncate(transcript_summary, 2800)}\n\n"
        'Return {"summary": "<3-4 concise sentences>", "top_strengths": ["..."], '
        '"focus_areas": ["..."], "practice_questions": ["..."], '
        '"communication": <0-100>, "technical": <0-100>, "confidence": <0-100>}'
    )
