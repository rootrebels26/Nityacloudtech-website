"""Resume-aware, conversational helpers for the AI Interview Coach.

These helpers make the interview feel like a real conversation even when the LLM
provider is unavailable (offline / local-fallback mode): they pull real project,
experience and skill facts out of the compacted resume snapshot, and they fold
the concrete term a candidate just said into the next follow-up so every
question visibly builds on the previous answer. No model calls; deterministic.
"""
from __future__ import annotations

import re
from typing import Any, Optional

__all__ = [
    "candidate_followup",
    "first_project_question",
    "mode_opening_question",
    "project_coverage_status",
    "rank_projects_for_role",
    "resume_context_block",
]

_STOPWORDS = {
    "the", "and", "with", "that", "this", "have", "from", "your", "you", "for",
    "was", "were", "are", "but", "not", "then", "than", "into", "about", "when",
    "what", "how", "why", "did", "does", "used", "use", "using", "also", "will",
    "would", "could", "should", "there", "their", "them", "they", "some", "very",
    "just", "like", "over", "under", "more", "most", "can", "our", "out", "all",
    "one", "two", "big", "data", "team", "project", "projects", "worked", "work",
}

# Rotating senior-level angles so probes never repeat verbatim.
_ANGLES = [
    "how would that behaviour hold up under real production load",
    "what failed first in production and how did you detect it before users did",
    "what trade-offs did you accept and what would you change at 10x scale",
    "how do you monitor it and prevent regressions once it is live",
]

_TOKEN_RE = re.compile(r"[A-Za-z][A-Za-z0-9+#./-]{2,}")


def _as_dict(value: Any) -> dict:
    return value if isinstance(value, dict) else {}


def _skills(resume: dict | None) -> list[str]:
    data = _as_dict(resume)
    return [str(s).strip() for s in (data.get("skills") or []) if str(s).strip()]


def _projects(resume: dict | None) -> list[dict]:
    data = _as_dict(resume)
    out: list[dict] = []
    for item in data.get("projects") or []:
        item = _as_dict(item)
        name = str(item.get("name") or item.get("title") or "").strip()
        if not name:
            continue
        bullets = [str(b).strip() for b in (item.get("bullets") or item.get("responsibilities") or []) if str(b).strip()]
        techs = [str(t).strip() for t in (item.get("tech_stack") or item.get("technologies") or []) if str(t).strip()]
        out.append({"name": name, "bullets": bullets, "technologies": techs})
    return out


def project_coverage_status(
    resume: dict | None,
    asked_topics: list[str] | None = None,
    history: list[dict] | None = None,
) -> dict[str, list[str]]:
    """Track which resume projects have been discussed vs. remain uncovered."""
    identified = [p["name"] for p in _projects(resume)]
    corpus_parts = [str(t or "") for t in (asked_topics or [])]
    for turn in (history or []):
        if isinstance(turn, dict) and turn.get("text"):
            corpus_parts.append(str(turn["text"]))
    corpus = " ".join(corpus_parts).lower()
    discussed: list[str] = []
    uncovered: list[str] = []
    for name in identified:
        if name.lower() in corpus:
            discussed.append(name)
        else:
            uncovered.append(name)
    return {
        "projects_identified": identified,
        "projects_discussed": discussed,
        "uncovered_projects": uncovered,
    }


def _experience(resume: dict | None) -> list[dict]:
    data = _as_dict(resume)
    out: list[dict] = []
    for item in data.get("experience") or []:
        item = _as_dict(item)
        title = str(item.get("title") or "").strip()
        if not title:
            continue
        bullets = [str(b).strip() for b in (item.get("bullets") or []) if str(b).strip()]
        out.append(
            {
                "title": title,
                "company": str(item.get("company") or "").strip(),
                "bullets": bullets,
            }
        )
    return out


def resume_context_block(
    resume: dict | None,
    limit: int = 1100,
    focus_query: str | None = None,
) -> str:
    """Compact, project-rich resume text for prompts (bounded size).

    When ``focus_query`` is supplied (e.g. candidate's latest answer or target topic),
    uses zero-dependency BM25 evidence retrieval so later-page roles, projects,
    education, and certifications are surfaced instead of truncated away.
    """
    data = _as_dict(resume)
    if not data:
        return ""
    parts: list[str] = []
    name = str(data.get("name") or "").strip()
    target = str(data.get("target_role") or "").strip()
    if name or target:
        parts.append(" | ".join(x for x in (name, target) if x))

    if focus_query and focus_query.strip():
        from app.services.resume.evidence_retriever import retrieve_resume_evidence

        hits = retrieve_resume_evidence(data, focus_query, top_k=4)
        if hits:
            ev_bits = [
                f"[{h['section']} p.{h['source_page']}] {h['text'][:220]}"
                for h in hits
            ]
            parts.append("Relevant Evidence: " + " | ".join(ev_bits))
            return " ; ".join(parts)[:limit]

    skills = _skills(resume)
    if skills:
        parts.append("Skills: " + ", ".join(skills[:16]))
    projects = _projects(resume)
    if projects:
        proj_bits = []
        for proj in projects[:4]:
            bullet = proj["bullets"][0][:90] if proj["bullets"] else ""
            proj_bits.append(f'{proj["name"]} ({bullet})' if bullet else proj["name"])
        parts.append("Projects: " + " | ".join(proj_bits))
    experience = _experience(resume)
    if experience:
        exp_bits = []
        for exp in experience[:3]:
            where = f" @ {exp['company']}" if exp["company"] else ""
            bullet = exp["bullets"][0][:80] if exp["bullets"] else ""
            exp_bits.append(f'{exp["title"]}{where}' + (f" ({bullet})" if bullet else ""))
        parts.append("Experience: " + " | ".join(exp_bits))
    return " ; ".join(parts)[:limit]


def rank_projects_for_role(
    resume: dict | None,
    job_role: str = "",
    job_description: str | None = None,
) -> list[dict[str, Any]]:
    """Rank extracted resume projects by alignment with the target role and JD."""
    projects = _projects(resume)
    if not projects:
        return []
    target_tokens = {
        t
        for t in re.findall(r"[a-z0-9+#.-]{2,}", f"{job_role} {job_description or ''}".lower())
        if t not in _STOPWORDS
    }
    ranked: list[dict[str, Any]] = []
    for idx, proj in enumerate(projects):
        blob = f"{proj['name']} {' '.join(proj['technologies'])} {' '.join(proj['bullets'])}".lower()
        matched = [tok for tok in target_tokens if tok in blob]
        tech_bonus = min(4, len(proj["technologies"])) * 3
        bullet_bonus = min(3, len(proj["bullets"])) * 2
        score = len(matched) * 12 + tech_bonus + bullet_bonus - idx
        reason = (
            f"Matches role/JD terms ({', '.join(sorted(matched)[:4])})"
            if matched
            else f"Demonstrates implementation depth ({len(proj['technologies'])} tech, {len(proj['bullets'])} details)"
        )
        ranked.append({
            "name": proj["name"],
            "technologies": proj["technologies"],
            "score": max(1, score),
            "reason": reason,
        })
    ranked.sort(key=lambda x: x["score"], reverse=True)
    return ranked


def first_project_question(
    resume: dict | None,
    job_role: str = "",
    job_description: str | None = None,
) -> Optional[dict]:
    """A resume-grounded opening / deep-dive question on the strongest role-aligned project."""
    ranked = rank_projects_for_role(resume, job_role=job_role, job_description=job_description)
    if ranked:
        top = ranked[0]
        name = top["name"]
        skills = top["technologies"][:4] or _skills(resume)[:4]
        focus = f"Architecture, trade-offs and failure modes in {name} ({top['reason']})"
        if skills:
            focus += f"; relevant skills: {', '.join(skills)}"
        role_hint = f" Since this {job_role} role values those skills," if job_role else ""
        return {
            "question": (
                f'I noticed your project "{name}".{role_hint} walk me through how you designed it — '
                f"the architecture, your personal contribution, the main trade-offs, and the hardest "
                f"issue you solved in it."
            ),
            "category": "Project",
            "focus": focus[:200],
            "project_name": name,
        }
    experience = _experience(resume)
    if experience:
        exp = experience[0]
        where = f" at {exp['company']}" if exp["company"] else ""
        return {
            "question": (
                f"You worked as {exp['title']}{where}. Take me through one system you owned "
                f"end-to-end and the trade-offs you made at scale."
            ),
            "category": "Project",
            "focus": f"Ownership and architecture in the {exp['title']} role"[:200],
            "project_name": exp["title"],
        }
    return None


def mode_opening_question(
    interview_mode: str,
    *,
    role: str,
    company: str | None,
    resume: dict | None,
    job_description: str | None = None,
) -> Optional[dict]:
    """Select an authentic opening question tailored to the 5 mock interview modes."""
    mode = (interview_mode or "full_length").strip().lower()
    comp = (company or "our team").strip()
    if mode == "hr_behavioral":
        return {
            "question": (
                f"Tell me about yourself and what motivates you to pursue the {role} role at {comp}, "
                "including a situation where you navigated a tough deadline or disagreement."
            ),
            "category": "behavioral",
            "focus": "Motivation, communication, ownership, and conflict resolution",
        }
    if mode == "project_deep_dive":
        return first_project_question(resume, job_role=role, job_description=job_description)
    if mode == "company_job":
        jd_hint = " and the job requirements" if job_description else ""
        return {
            "question": (
                f"Looking at {comp}'s {role} role{jd_hint}, which part of your past work or project "
                f"experience maps most directly to the day-to-day responsibilities, and why?"
            ),
            "category": "company_fit",
            "focus": f"Company & job-description alignment for {role} at {comp}",
        }
    if mode == "technical":
        skills = _skills(resume)[:4]
        skill_text = ", ".join(skills) if skills else role
        return {
            "question": (
                f"Let's dive into core {role} engineering. Thinking about {skill_text}, "
                "how would you design, test, and troubleshoot a high-throughput production workflow?"
            ),
            "category": "technical",
            "focus": f"Core technical depth for {role}",
        }
    # full_length: prioritize strongest relevant resume project when available
    return first_project_question(resume, job_role=role, job_description=job_description)


def _salient_term(message: str, resume: dict | None) -> str:
    """Pick the most resume-relevant concrete term the candidate just said."""
    text = (message or "").strip()
    if not text:
        return ""
    context = resume_context_block(resume).lower()
    candidates = [t for t in _TOKEN_RE.findall(text) if t.lower() not in _STOPWORDS]
    if not candidates:
        return ""
    for token in candidates:
        if token.lower() in context:
            return token
    return max(candidates, key=len)


def candidate_followup(
    *,
    role: str,
    message: str,
    resume: dict | None,
    turn: int = 1,
    asked: Optional[list[str]] = None,
) -> str:
    """A natural, candidate-aware follow-up for offline / fallback mode.

    References what the candidate actually said, or their real project, and asks
    exactly one sharper question. Never restates the original question.
    """
    asked = asked or []
    angle = _ANGLES[(max(1, turn) - 1) % len(_ANGLES)]
    term = _salient_term(message, resume)
    if term:
        return f'You mentioned "{term}". {angle[:1].upper() + angle[1:]}?'

    projects = _projects(resume)
    if projects:
        not_asked = [
            p["name"] for p in projects if p["name"].lower() not in " ".join(asked).lower()
        ]
        target = (not_asked or [projects[0]["name"]])[0]
        return f'Let\'s go deeper on your project "{target}". {angle[:1].upper() + angle[1:]}?'

    return f"Good. Zooming out: as a {role}, {angle}?"


