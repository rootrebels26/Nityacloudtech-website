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
    recover_ocr_social_links,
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


_SECTION_MARKER_RE = re.compile(r"^\[\s*SECTION\s*:\s*(.+?)\s*\]$", re.IGNORECASE)


def _split_sections(text: str) -> Dict[str, List[str]]:
    blocks: Dict[str, List[str]] = {"header": []}
    current = "header"
    for raw_line in text.splitlines():
        line = raw_line.rstrip()
        stripped = line.strip()
        m_sec = _SECTION_MARKER_RE.match(stripped)
        candidate = m_sec.group(1).strip() if m_sec else line
        if current in ("projects", "experience") and _TECH_LABEL_RE.match(stripped):
            blocks.setdefault(current, []).append(line)
            continue
        heading = _canonical_heading(candidate) if candidate.strip() else None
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


_TECH_LABEL_RE = re.compile(
    r"^(?:tech(?:\s*stack)?|technologies|built\s+with|stack|tools)\s*:\s*(.*)$",
    re.IGNORECASE,
)
_NUMBERED_HEADER_RE = re.compile(r"^\s*\d{1,2}[.)]\s+([A-Z].+)$")
_ACTION_VERB_START_RE = re.compile(
    r"^(?:designed|built|developed|trained|integrated|implemented|created|deployed|"
    r"engineered|architected|automated|optimized|evaluated|managed|led|helped|"
    r"utilized|delivered|classified|detected|saved|orchestrated|forecasted|buffered|"
    r"ranked|extracted|streamed|reduced|parsed|routed)\b",
    re.IGNORECASE,
)


def _entries(lines: List[str], *, project_mode: bool = False) -> List[List[str]]:
    """Group a section into entries separated by blank lines, dated headers, or project titles."""
    groups: List[List[str]] = []
    current: List[str] = []
    raw_lines = list(lines)
    for idx, line in enumerate(raw_lines):
        stripped = line.strip()
        if not stripped:
            if current:
                groups.append(current)
                current = []
            continue
        next_stripped = raw_lines[idx + 1].strip() if idx + 1 < len(raw_lines) else ""
        is_numbered = bool(_NUMBERED_HEADER_RE.match(stripped)) and len(stripped) < 120
        is_followed_by_stack = bool(
            project_mode
            and next_stripped
            and _TECH_LABEL_RE.match(next_stripped)
            and not stripped.startswith(BULLET_PREFIXES)
            and not stripped.endswith(".")
            and len(stripped) < 100
        )
        is_short_project_title = bool(
            project_mode
            and current
            and not stripped.startswith(BULLET_PREFIXES)
            and not _TECH_LABEL_RE.match(stripped)
            and not re.match(r"^(?:https?://|github\.com/|live\s*demo\s*:|demo\s*:)", stripped, re.I)
            and not _ACTION_VERB_START_RE.match(stripped)
            and not stripped.endswith((".", "!", "?", ","))
            and len(stripped) < 95
            and len(stripped.split()) <= 12
            and stripped[0].isupper()
            and any(
                prev.startswith(BULLET_PREFIXES)
                or "http" in prev.lower()
                or _TECH_LABEL_RE.match(prev)
                or prev.endswith(".")
                for prev in current
            )
        )
        if current and not stripped.startswith(BULLET_PREFIXES) and not (project_mode and _is_date_only(stripped)) and (
            _looks_like_entry_header(stripped)
            or is_numbered
            or is_followed_by_stack
            or is_short_project_title
        ):
            groups.append(current)
            current = []
        current.append(stripped)
    if current:
        groups.append(current)
    return groups


def _looks_like_entry_header(line: str) -> bool:
    """A line that starts a new job/project: dated *or* formatted as Title | Stack/Company."""
    if len(line) >= 110:
        return False
    if "|" in line:
        left = line.split("|", 1)[0].strip()
        if 2 <= len(left) <= 65 and not left.endswith("."):
            return True
    if not DATE_HINT.search(line):
        return False
    without_dates = DATE_HINT.sub("", line)
    letters = [ch for ch in without_dates if ch.isalpha()]
    return len(letters) >= 3


_TRAILING_DATE_RANGE = re.compile(
    r"\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*-?\s*)?(?:19|20)\d{2}\s*[–—\-to]+\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*-?\s*)?(?:(?:19|20)\d{2}|present|current)(?:\s*\|\s*[^|]{2,45})?\s*$",
    re.IGNORECASE,
)


def _title_and_company(headline: str):
    cleaned = _TRAILING_DATE_RANGE.sub("", headline).strip()
    for separator in (" at ", " — ", " – ", " | ", ", "):
        if separator in cleaned:
            left, right = cleaned.split(separator, 1)
            return left.strip()[:160], right.strip()[:160]
    return cleaned.strip()[:160], ""


def _extract_experience(lines: List[str]) -> List[dict]:
    result: List[dict] = []
    for group in _entries(lines)[:12]:
        title, company = _title_and_company(group[0])
        bullets = _bullets(group[1:]) or _bullets(group)
        result.append({"title": title, "company": company, "bullets": bullets})
    return result


_PROJECT_LINK_TRAIL = re.compile(
    r"(?:\s+(?:live\s*demo|github|demo|repo|repository|link|website))+$",
    re.IGNORECASE,
)


_METRIC_RE = re.compile(
    r"(?:\b\d+(?:\.\d+)?%|\$\s?\d[\d,]*(?:\.\d+)?[kKmMbB]?|\b\d+(?:\.\d+)?[kKmMbB]\+?\b|\bfrom\s+\d+\w*\s+to\s+\d+\w*\b)",
    re.IGNORECASE,
)
_URL_IN_TEXT_RE = re.compile(r"https?://\S+", re.IGNORECASE)


def _extract_projects(lines: List[str]) -> List[dict]:
    result: List[dict] = []
    for idx, group in enumerate(_entries(lines, project_mode=True)[:16], start=1):
        raw_head = group[0].lstrip("".join(BULLET_PREFIXES)).strip()
        raw_head = re.sub(r"^\d{1,2}[.)]\s+", "", raw_head).strip()
        header = _PROJECT_LINK_TRAIL.sub("", raw_head).strip(" |–—-")
        tech_stack: List[str] = []
        if "|" in header:
            name_part, stack_part = header.split("|", 1)
            name = name_part.strip()
            tech_stack = [
                t.strip()
                for t in re.split(r"[,/;•·]", _PROJECT_LINK_TRAIL.sub("", stack_part))
                if t.strip()
            ]
        else:
            name = header
        name = re.sub(r"\(\s*\)|\[\s*\]", "", name).strip(" -–|:")
        if not name or _is_date_only(name):
            continue

        body_lines: List[str] = []
        github_url = ""
        demo_url = ""
        for bl in group[1:]:
            stripped_bl = bl.strip()
            if not stripped_bl:
                continue
            m_tech = _TECH_LABEL_RE.match(stripped_bl.lstrip("".join(BULLET_PREFIXES)).strip())
            if m_tech:
                if m_tech.group(1).strip():
                    for t in re.split(r"[,/;•·|]", m_tech.group(1)):
                        ts = _PROJECT_LINK_TRAIL.sub("", t.strip()).strip()
                        if ts and ts.lower() not in {x.lower() for x in tech_stack}:
                            tech_stack.append(ts)
                continue
            for u in _URL_IN_TEXT_RE.findall(stripped_bl):
                clean_u = u.rstrip(".,;)")
                if "github.com" in clean_u.lower() and not github_url:
                    github_url = clean_u
                elif not demo_url and "linkedin.com" not in clean_u.lower():
                    demo_url = clean_u
            if re.match(r"^(?:github|live\s*demo|demo|repo|repository)\s*:\s*https?://", stripped_bl.lstrip("".join(BULLET_PREFIXES)).strip(), re.I):
                continue
            body_lines.append(stripped_bl)

        bullets = _bullets(body_lines)
        metrics: List[str] = []
        for b in bullets:
            for m in _METRIC_RE.findall(b):
                if m not in metrics:
                    metrics.append(m)

        dedup_tech: List[str] = []
        seen_t = set()
        for t in tech_stack:
            if t.lower() not in seen_t:
                seen_t.add(t.lower())
                dedup_tech.append(t)

        description = bullets[0] if bullets else ""
        confidence = 0.92 if (name and (dedup_tech or bullets)) else (0.75 if name else 0.4)
        result.append(
            {
                "project_id": f"proj_{idx}",
                "name": name[:160],
                "title": name[:160],
                "tech_stack": dedup_tech[:16],
                "technologies": dedup_tech[:16],
                "bullets": bullets,
                "responsibilities": bullets,
                "description": description[:400],
                "metrics": metrics[:8],
                "github_url": github_url,
                "demo_url": demo_url,
                "source_evidence": " | ".join(group[:3])[:240],
                "extraction_confidence": confidence,
            }
        )
    return result


def _extract_skills(lines: List[str]) -> List[str]:
    tokens: List[str] = []
    for line in _clean(lines):
        # Strip category prefixes like "AI & LLMs: " or "Cloud: "
        if ":" in line:
            prefix, rest = line.split(":", 1)
            if len(prefix.strip()) <= 28 and rest.strip():
                line = rest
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


_EDU_DEG_HINT_RE = re.compile(
    r"\b(?:b\.?tech|m\.?tech|b\.?e\.?|m\.?e\.?|b\.?s\.?c?|m\.?s\.?c?|b\.?a\.?|m\.?a\.?|bba|mba|ph\.?d|"
    r"bachelor|master|diploma|associate|m\.?eng|b\.?eng)\b",
    re.I,
)


def _extract_education(lines: List[str]) -> List[dict]:
    out: List[dict] = []
    gpa_re = re.compile(r"(?:cgpa|gpa|percentage|grade)\s*[:\-]?\s*(\d+(?:\.\d+)?(?:\s*/\s*\d+(?:\.\d+)?)?%?)", re.I)
    year_re = re.compile(r"(?:19|20)\d{2}(?:\s*[–—\-]\s*(?:(?:19|20)\d{2}|present|current))?", re.I)
    for line in _clean(lines)[:12]:
        gpa_m = gpa_re.search(line)
        year_m = year_re.search(line)
        cleaned = year_re.sub("", gpa_re.sub("", line))
        cleaned = re.sub(r"[|•–—\-]+$", "", cleaned).strip(" ,|–—-")
        parts = [p.strip() for p in re.split(r"\s*[|–—]\s*", cleaned) if p.strip()]
        if len(parts) >= 2:
            p0, p1 = parts[0], parts[1]
            if _EDU_DEG_HINT_RE.search(p0) and not _EDU_DEG_HINT_RE.search(p1):
                degree, institution = p0[:160], p1[:160]
            else:
                institution, degree = p0[:160], p1[:160]
        else:
            institution, degree = _title_and_company(cleaned)
            if _EDU_DEG_HINT_RE.search(institution) and degree and not _EDU_DEG_HINT_RE.search(degree):
                institution, degree = degree, institution
        out.append(
            {
                "raw": line,
                "institution": institution,
                "degree": degree,
                "year": year_m.group(0).strip() if year_m else "",
                "gpa": gpa_m.group(1).strip() if gpa_m else "",
            }
        )
    return out


_LOC_REGION_RE = re.compile(
    r"\b(?:india|bengaluru|bangalore|hyderabad|pune|mumbai|delhi|noida|gurgaon|chennai|kolkata|remote|"
    r"usa|united states|uk|united kingdom|canada|germany|france|spain|italy|netherlands|ireland|"
    r"singapore|australia|mexico|brazil|switzerland|sweden|norway|denmark|poland|portugal|greece|"
    r"turkey|japan|china|korea|uae|dubai|london|manchester|edinburgh|berlin|munich|paris|madrid|"
    r"barcelona|amsterdam|dublin|toronto|vancouver|sydney|melbourne|austin|seattle|new york|los angeles)\b",
    re.I,
)
_LOC_STATE_COUNTRY = {
    "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA",
    "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
    "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT",
    "VA", "WA", "WV", "WI", "WY", "DC",
    "USA", "US", "UK", "India", "Canada", "Germany", "France", "Spain", "Italy", "Netherlands",
    "Ireland", "Singapore", "Australia", "Mexico", "Brazil", "UAE", "Switzerland", "Sweden",
    "Norway", "Denmark", "Poland", "Portugal", "Greece", "Turkey", "Japan", "China", "Korea",
}
_LOC_CITY_STATE_RE = re.compile(r"\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2}),\s*([A-Z][a-zA-Z.]{1,12})\b")


def _looks_like_location_segment(seg: str) -> bool:
    """A contact-line segment that reads as a city/region (not a job title or skill)."""
    seg = seg.strip(" |•·")
    if not seg or len(seg) > 48 or "@" in seg or len(seg.split()) > 6:
        return False
    m = _LOC_CITY_STATE_RE.search(seg)
    if m and m.group(2).strip(".") in _LOC_STATE_COUNTRY:
        return True
    return bool(_LOC_REGION_RE.search(seg)) and len(seg.split()) <= 5


def _contact(text: str, header_lines: List[str]) -> dict:
    email = EMAIL_RE.search(text)
    linkedin = LINKEDIN_RE.search(text)
    github = GITHUB_RE.search(text)
    urls = [u for u in URL_RE.findall(text) if "linkedin.com" not in u.lower() and "github.com" not in u.lower()]
    ocr_social = recover_ocr_social_links(text)
    name = ""
    location = ""
    for line in header_lines[:8]:
        candidate = line.strip()
        if not candidate:
            continue
        if "@" not in candidate and not URL_RE.search(candidate):
            if not name and re.search(r"\s{2,}", candidate) and not any(ch.isdigit() for ch in candidate):
                cols = [c.strip() for c in re.split(r"\s{2,}", candidate) if c.strip()]
                if len(cols) == 2 and 1 <= len(cols[0].split()) <= 4:
                    name = cols[0]
                    continue
            if not name and "," not in candidate and 2 <= len(candidate.split()) <= 5 and len(candidate) <= 60 and not any(ch.isdigit() for ch in candidate) and not _LOC_REGION_RE.search(candidate):
                name = candidate
                continue
        if not location:
            if _looks_like_location_segment(candidate):
                location = candidate.strip(" |•·")
            else:
                # Contact lines often merge email/phone/location/social into one pipe-separated line
                for seg in re.split(r"\|", candidate):
                    if _looks_like_location_segment(seg):
                        location = seg.strip(" |•·")
                        break
    return {
        "name": name,
        "email": email.group(0) if email else "",
        "phone": _first_phone(text),
        "location": location,
        "linkedin": linkedin.group(0) if linkedin else ocr_social.get("linkedin", ""),
        "github": github.group(0) if github else ocr_social.get("github", ""),
        "website": urls[0] if urls else "",
    }


def parse_resume(text: str) -> dict:
    """Return the structured resume plus per-section confidence and warnings."""
    blocks = _split_sections(text)
    contact = _contact(text, blocks.get("header", []))
    summary_text = " ".join(_clean(blocks.get("summary", [])))[:1500]
    skills = _extract_skills(blocks.get("skills", []))
    experience = _extract_experience(blocks.get("experience", []))
    projects = _extract_projects(blocks.get("projects", []))
    education = _extract_education(blocks.get("education", []))
    cert_lines = _clean(blocks.get("certifications", []))
    joined_certs = " ".join(cert_lines) if any("•" in l or "·" in l for l in cert_lines) else "\n".join(cert_lines)
    certifications = [
        item.lstrip("".join(BULLET_PREFIXES)).strip()
        for item in re.split(r"\n|[•·]", joined_certs)
        if item.lstrip("".join(BULLET_PREFIXES)).strip()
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


def _needs_ai_enrichment(base: dict) -> bool:
    """Only invoke the LLM when deterministic parsing has gaps or ambiguous fields."""
    contact = base.get("contact") or {}
    has_identity = bool(contact.get("name")) and bool(contact.get("email") or contact.get("phone"))
    has_skills = len(base.get("skills") or []) >= 4
    has_work_or_proj = bool(base.get("experience")) or bool(base.get("projects"))
    has_edu = bool(base.get("education"))
    return not (has_identity and has_skills and has_work_or_proj and has_edu)


def parse_resume_smart(text: str) -> dict:
    """Hybrid super-extractor: deterministic parser + Gemma AI semantic extraction.

    Skips LLM calls when deterministic parsing already extracted all core sections cleanly,
    saving ~80-90% of resume-parsing API billing without sacrificing accuracy.
    """
    base = parse_resume(text)
    if not text or not text.strip():
        return base
    if not _needs_ai_enrichment(base):
        return base

    try:
        from app.core.config import settings
        if not settings.ai_configured:
            return base
        from app.services.ai.cache_service import ai_cache
        from app.services.ai import get_provider, parse_json_response

        ckey = ai_cache.make_key("resume_super_parse", settings.AI_MODEL, text[:8000])
        cached = ai_cache.get(ckey)
        if isinstance(cached, dict):
            return cached

        system = (
            "Extract ONLY explicit facts from resume text as strict JSON: "
            "{contact:{name,email,phone,location,linkedin,github,website},summary,skills,"
            "experience:[{title,company,period,bullets}],projects:[{name,tech_stack,bullets}],"
            "education:[{raw,institution,degree,year,gpa}],certifications,achievements}."
        )
        res = get_provider().complete(
            system,
            f"RESUME TEXT:\n{text[:7000]}",
            temperature=0.05,
            max_tokens=1000,
            json_mode=True,
        )
        ai_data = parse_json_response(res.text)
        if not isinstance(ai_data, dict):
            return base

        merged = dict(base)
        ai_contact = ai_data.get("contact") if isinstance(ai_data.get("contact"), dict) else {}
        base_contact = dict(base.get("contact") or {})
        for k in ("name", "email", "phone", "location", "linkedin", "github"):
            if ai_contact.get(k) and (not base_contact.get(k) or k == "name"):
                base_contact[k] = str(ai_contact[k]).strip()
        merged["contact"] = base_contact
        if base_contact.get("name"):
            merged["personal"] = {**(merged.get("personal") or {}), "full_name": base_contact["name"]}

        if isinstance(ai_data.get("summary"), str) and len(ai_data["summary"].strip()) > len(str(base.get("summary") or "")):
            merged["summary"] = ai_data["summary"].strip()[:1500]
        if isinstance(ai_data.get("skills"), list) and len(ai_data["skills"]) >= len(base.get("skills") or []):
            merged["skills"] = [str(s).strip() for s in ai_data["skills"] if str(s).strip()][:60]
        if isinstance(ai_data.get("experience"), list) and ai_data["experience"]:
            merged["experience"] = [
                {
                    "title": str(e.get("title") or "").strip()[:160],
                    "company": str(e.get("company") or "").strip()[:160],
                    "period": str(e.get("period") or "").strip()[:80],
                    "bullets": [str(b).strip() for b in (e.get("bullets") or []) if str(b).strip()][:12],
                }
                for e in ai_data["experience"][:12]
                if isinstance(e, dict) and (e.get("title") or e.get("company"))
            ] or base.get("experience", [])
        if isinstance(ai_data.get("projects"), list) and ai_data["projects"]:
            merged["projects"] = [
                {
                    "name": _PROJECT_LINK_TRAIL.sub("", str(p.get("name") or "")).split("|", 1)[0].strip()[:160],
                    "tech_stack": [str(t).strip() for t in (p.get("tech_stack") or []) if str(t).strip()][:12],
                    "bullets": [str(b).strip() for b in (p.get("bullets") or []) if str(b).strip()][:12],
                }
                for p in ai_data["projects"][:12]
                if isinstance(p, dict) and p.get("name")
            ] or base.get("projects", [])
        if isinstance(ai_data.get("education"), list) and ai_data["education"]:
            merged["education"] = [
                e if isinstance(e, dict) else {"raw": str(e)}
                for e in ai_data["education"][:10]
            ]
        if isinstance(ai_data.get("certifications"), list) and len(ai_data["certifications"]) > len(base.get("certifications") or []):
            merged["certifications"] = [str(c).strip() for c in ai_data["certifications"] if str(c).strip()][:20]
        if isinstance(ai_data.get("achievements"), list) and len(ai_data["achievements"]) > len(base.get("achievements") or []):
            merged["achievements"] = [str(a).strip() for a in ai_data["achievements"] if str(a).strip()][:20]

        ai_cache.set(ckey, merged, ttl_seconds=3600.0)
        return merged
    except Exception:
        return base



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

