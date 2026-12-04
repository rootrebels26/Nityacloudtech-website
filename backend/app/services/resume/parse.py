"""Heuristic resume parsing — deterministic, offline, and honest about gaps.

The output matches the shape the rest of the platform already understands
(``experience`` = [{title, company, bullets}], ``projects`` = [{name, bullets}])
so AI generation, ATS scoring and the editor all keep working unchanged.

Every section carries a confidence value derived from what was actually found
in the uploaded document. Nothing is inferred: a missing phone number stays
missing, and the candidate is asked to fill it in.
"""
from __future__ import annotations

import re
from typing import Dict, List, Optional

from app.services.resume.extract import (
    EMAIL_RE,
    GITHUB_RE,
    LINKEDIN_RE,
    PHONE_RE,
    URL_RE,
    SECTION_ALIASES,
    _canonical_heading,
)

BULLET_PREFIXES = ("-", "•", "·", "*", "–", "—", "▪", "◦")
DATE_HINT = re.compile(
    r"(19|20)\d{2}|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|present", re.I
)
STOP_WORDS = {
    "the", "and", "for", "with", "that", "this", "from", "your", "have", "has",
    "are", "was", "were", "will", "you", "our", "their", "must", "should", "can",
    "who", "a", "an", "to", "of", "in", "on", "at", "as", "by", "it", "or", "be",
}


def _split_sections(text: str) -> Dict[str, List[str]]:
    blocks: Dict[str, List[str]] = {"header": []}
    current = "header"
    for raw_line in text.splitlines():
        line = raw_line.rstrip()
        heading = _canonical_heading(line) if line.strip() else None
        if heading:
            current = heading
            blocks.setdefault(current, [])
            continue
        blocks.setdefault(current, []).append(line)
    return blocks


def _clean(lines: List[str]) -> List[str]:
    return [line.strip() for line in lines if line.strip()]


MONTH_WORDS = re.compile(
    r"jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|present|current", re.I
)
DATE_NOISE = re.compile(r"[0-9\s\-–—/.,()]")


def _is_date_only(line: str) -> bool:
    """True for a line that carries only a date range (e.g. '2022 - Present')."""
    remainder = MONTH_WORDS.sub("", DATE_NOISE.sub("", line))
    return not remainder.strip()


def _bullets(lines: List[str]) -> List[str]:
    out: List[str] = []
    for line in lines:
        stripped = line.strip()
        if not stripped or _is_date_only(stripped):
            continue
        out.append(stripped.lstrip("".join(BULLET_PREFIXES)).strip())
    cleaned = [item for item in out if item]
    # Never lose everything just because an entry was a date line only.
    return cleaned[:12] if cleaned else _clean(lines)[:12]


def _entries(lines: List[str]) -> List[List[str]]:
    """Group a section into entries separated by blank lines or a dated header."""
    groups: List[List[str]] = []
    current: List[str] = []
    for line in lines:
        stripped = line.strip()
        if not stripped:
            if current:
                groups.append(current)
                current = []
            continue
        if (
            current
            and _looks_like_entry_header(stripped)
            and not stripped.startswith(BULLET_PREFIXES)
        ):
            groups.append(current)
            current = []
        current.append(stripped)
    if current:
        groups.append(current)
    return groups


def _looks_like_entry_header(line: str) -> bool:
    """A line that starts a new job/project: dated *and* carrying a title."""
    if len(line) >= 90 or not DATE_HINT.search(line):
        return False
    without_dates = DATE_HINT.sub("", line)
    letters = [ch for ch in without_dates if ch.isalpha()]
    return len(letters) >= 3


def _title_and_company(headline: str):
    for separator in (" at ", " | ", " — ", " – ", ", "):
        if separator in headline:
            left, right = headline.split(separator, 1)
            return left.strip()[:160], right.strip()[:160]
    return headline.strip()[:160], ""


def _extract_experience(lines: List[str]) -> List[dict]:
    result: List[dict] = []
    for group in _entries(lines)[:12]:
        title, company = _title_and_company(group[0])
        bullets = _bullets(group[1:]) or _bullets(group)
        result.append({"title": title, "company": company, "bullets": bullets})
    return result


def _extract_projects(lines: List[str]) -> List[dict]:
    result: List[dict] = []
    for group in _entries(lines)[:12]:
        result.append(
            {"name": group[0][:160], "bullets": _bullets(group[1:]) or _bullets(group)}
        )
    return result


def _extract_skills(lines: List[str]) -> List[str]:
    tokens: List[str] = []
    for line in _clean(lines):
        for part in re.split(r"[,|/;•·\u2022]|\s{2,}", line):
            value = part.strip(" .-–")
            if 1 < len(value) <= 40:
                tokens.append(value)
    seen, ordered = set(), []
    for token in tokens:
        key = token.lower()
        if key not in seen:
            seen.add(key)
            ordered.append(token)
    return ordered[:60]


PHONE_CANDIDATE = re.compile(r"\+?\d[\d\s\-().]{7,}\d")


def _first_phone(text: str) -> str:
    """A phone number must carry 10-15 digits (so dates are not mistaken for one)."""
    for match in PHONE_CANDIDATE.finditer(text):
        digits = re.sub(r"\D", "", match.group(0))
        if 10 <= len(digits) <= 15:
            return match.group(0).strip()
    return ""


def _contact(text: str, header_lines: List[str]) -> dict:
    email = EMAIL_RE.search(text)
    linkedin = LINKEDIN_RE.search(text)
    github = GITHUB_RE.search(text)
    name = ""
    location = ""
    loc_re = re.compile(r"\b(?:india|bengaluru|bangalore|hyderabad|pune|mumbai|delhi|noida|gurgaon|chennai|kolkata|remote)\b", re.I)
    for line in header_lines[:6]:
        candidate = line.strip()
        if not candidate or "@" in candidate or URL_RE.search(candidate):
            continue
        if not name and 2 <= len(candidate.split()) <= 5 and len(candidate) <= 60 and not any(ch.isdigit() for ch in candidate) and not loc_re.search(candidate):
            name = candidate
            continue
        if not location and (loc_re.search(candidate) or ("," in candidate and len(candidate) <= 45 and not any(ch.isdigit() for ch in candidate))):
            location = candidate.strip(" |•·")
    return {
        "name": name,
        "email": email.group(0) if email else "",
        "phone": _first_phone(text),
        "location": location,
        "linkedin": linkedin.group(0) if linkedin else "",
        "github": github.group(0) if github else "",
    }


def parse_resume(text: str) -> dict:
    """Return the structured resume plus per-section confidence and warnings."""
    blocks = _split_sections(text)
    contact = _contact(text, blocks.get("header", []))
    summary_text = " ".join(_clean(blocks.get("summary", [])))[:1500]
    skills = _extract_skills(blocks.get("skills", []))
    experience = _extract_experience(blocks.get("experience", []))
    projects = _extract_projects(blocks.get("projects", []))
    education = [{"raw": line} for line in _clean(blocks.get("education", []))][:10]
    certifications = [
        line.lstrip("".join(BULLET_PREFIXES)).strip()
        for line in _clean(blocks.get("certifications", []))
        if line.lstrip("".join(BULLET_PREFIXES)).strip()
    ][:20]
    achievements = [
        line.lstrip("".join(BULLET_PREFIXES)).strip()
        for line in _clean(blocks.get("achievements", []))
        if line.lstrip("".join(BULLET_PREFIXES)).strip()
    ][:20]

    found = {
        "contact": 1.0 if contact["email"] or contact["phone"] else 0.0,
        "summary": 0.9 if summary_text else 0.0,
        "skills": 0.9 if skills else 0.0,
        "experience": 0.8 if experience else 0.0,
        "education": 0.7 if education else 0.0,
        "projects": 0.8 if projects else 0.0,
    }
    missing = [key for key, value in found.items() if value == 0]
    warnings: List[str] = []
    if missing:
        warnings.append("incomplete_sections: " + ", ".join(missing))

    return {
        "contact": contact,
        "summary": summary_text,
        "skills": skills,
        "experience": experience,
        "education": education,
        "projects": projects,
        "certifications": certifications,
        "achievements": achievements,
        "confidence": found,
        "missing_sections": missing,
        "warnings": warnings,
        "detected_sections": [key for key in blocks if blocks[key]],
    }



_SHORT_TECH = {"ai", "ml", "bi", "ci", "cd", "s3", "qa", "go", "c#", "r", "db"}


def _keywords(text: str) -> set:
    words = {
        word
        for word in re.findall(r"[A-Za-z][A-Za-z0-9+#.\-]{1,}", text.lower())
        if word not in STOP_WORDS and (len(word) >= 3 or word in _SHORT_TECH)
    }
    return words


def local_ats_score(data: dict, job_description: Optional[str] = None) -> dict:
    """Deterministic ATS estimate. Never claims AI-grade judgement."""
    breakdown: Dict[str, int] = {}
    contact = data.get("contact") or {}
    breakdown["contact"] = 15 if contact.get("email") else 0
    summary = str(data.get("summary") or "")
    breakdown["summary"] = 15 if len(summary) >= 120 else (8 if summary else 0)
    breakdown["skills"] = min(20, len(data.get("skills") or []) * 2)

    experience = [x for x in (data.get("experience") or []) if isinstance(x, dict)]
    projects = [x for x in (data.get("projects") or []) if isinstance(x, dict)]
    exp_bullets = [b for item in experience for b in (item.get("bullets") or []) if str(b).strip()]
    proj_bullets = [b for item in projects for b in (item.get("bullets") or []) if str(b).strip()]
    all_bullets = exp_bullets + proj_bullets
    # Freshers with strong Projects receive proportional structure credit
    breakdown["experience"] = min(20, len(exp_bullets) * 3 + len(proj_bullets) * 2)
    quantified = sum(1 for bullet in all_bullets if re.search(r"\d", str(bullet)))
    breakdown["impact"] = min(15, quantified * 3)
    breakdown["structure"] = 10 if data.get("education") else 5

    jd_overlap = None
    if job_description:
        resume_words = _keywords(
            " ".join(
                [
                    summary,
                    " ".join(str(s) for s in (data.get("skills") or [])),
                    " ".join(str(item.get("title") or "") + " " + str(item.get("company") or "") for item in experience),
                    " ".join(str(item.get("name") or "") for item in projects),
                    " ".join(str(b) for b in all_bullets),
                    " ".join(str(c) for c in (data.get("certifications") or [])),
                    " ".join(str(a) for a in (data.get("achievements") or [])),
                ]
            )
        )
        jd_words = _keywords(job_description)
        matched = sorted(jd_words & resume_words)
        missing = sorted(jd_words - resume_words)[:40]
        overlap = round(100 * len(matched) / max(len(jd_words), 1))
        breakdown["jd_match"] = int(overlap * 0.15)
        jd_overlap = {"percent": overlap, "matched": matched[:40], "missing": missing}

    total = max(0, min(100, sum(breakdown.values())))
    suggestions: List[str] = []
    if breakdown["contact"] == 0:
        suggestions.append("Add a valid email address so recruiters and ATS parsers can contact you.")
    if breakdown["summary"] < 15:
        suggestions.append("Write a concise 2-4 sentence professional summary (120+ characters) tailored to your target role.")
    if breakdown["skills"] < 14:
        suggestions.append("List 8-15 relevant technical skills using standard industry terms.")
    if breakdown["experience"] < 12:
        suggestions.append("Add more bullet points under work experience or projects describing your concrete work.")
    if breakdown["impact"] < 9:
        suggestions.append("Quantify impact in bullets where honest metrics exist (latency, cost, accuracy, users).")
    if jd_overlap and jd_overlap["missing"]:
        suggestions.append(
            "Consider adding matching keywords from the job description that reflect your real experience: "
            + ", ".join(jd_overlap["missing"][:8])
        )

    return {
        "score": total,
        "breakdown": breakdown,
        "max_breakdown": {
            "contact": 15,
            "summary": 15,
            "skills": 20,
            "experience": 20,
            "impact": 15,
            "structure": 10,
            "jd_match": 15,
        },
        "jd_match": jd_overlap,
        "suggestions": suggestions,
        "method": "local_heuristic",
        "note": (
            "Heuristic ATS estimate based on section completeness, bullet depth, quantified impact, "
            "and keyword overlap. No external ATS guarantees identical scoring across platforms."
        ),
        "section_names": sorted(SECTION_ALIASES),
    }

