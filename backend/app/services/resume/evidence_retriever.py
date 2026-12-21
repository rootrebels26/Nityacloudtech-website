"""Zero-dependency, section/page-aware BM25 evidence retriever for long resumes.

Selectively adapts the useful concepts from ``structured-rag-pdf``:
- Source-grounded structured units (retaining exact ``section``, ``source_page``, ``text``).
- Targeted top-K retrieval by query relevance (BM25 scoring, pure Python stdlib).
- No Chroma, no LangChain, no OpenAI, no fixed-size blind chunking, and zero extra RAM.

Used primarily by **AI Interview Coach** when a resume has many roles/projects
(e.g. 5-10 pages) so later-page evidence is never silently dropped by fixed prompt caps.
"""
from __future__ import annotations

import math
import re
from collections import Counter
from typing import Any, Dict, List, Optional

_TOKEN_RE = re.compile(r"[a-z0-9][a-z0-9+#./-]*")
_STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "your", "have", "has",
    "are", "was", "were", "will", "you", "our", "their", "into", "about", "when",
    "what", "how", "why", "did", "does", "used", "use", "using", "also", "can",
    "all", "one", "two", "more", "most", "over", "under", "some", "very", "just",
}


def _tokenize(text: str) -> List[str]:
    return [
        tok for tok in _TOKEN_RE.findall((text or "").lower())
        if len(tok) >= 2 and tok not in _STOPWORDS
    ]


def build_evidence_units(resume: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Convert a canonical resume profile into section- & page-grounded evidence units."""
    data = resume if isinstance(resume, dict) else {}
    units: List[Dict[str, Any]] = []
    uid = 0

    def _add(section: str, text: str, source_page: Optional[int] = 1, label: str = "") -> None:
        nonlocal uid
        clean = (text or "").strip()
        if not clean:
            return
        uid += 1
        units.append({
            "unit_id": f"{section}_{uid}",
            "section": section,
            "label": label[:120],
            "source_page": source_page,
            "text": clean,
        })

    if data.get("summary") or data.get("professionalSummary"):
        _add("summary", str(data.get("summary") or data.get("professionalSummary")), 1, "Summary")

    skills = data.get("skills") or []
    if skills:
        flat: List[str] = []
        for s in skills:
            if isinstance(s, dict):
                cat = s.get("categoryName") or s.get("category") or ""
                items = ", ".join(str(x) for x in (s.get("items") or []))
                if items:
                    _add("skills", f"{cat}: {items}" if cat else items, 1, cat or "Skills")
            elif str(s).strip():
                flat.append(str(s).strip())
        if flat:
            _add("skills", ", ".join(flat), 1, "Skills")

    for idx, exp in enumerate(data.get("experience") or [], start=1):
        if not isinstance(exp, dict):
            continue
        title = str(exp.get("title") or exp.get("position") or "").strip()
        company = str(exp.get("company") or "").strip()
        dates = " - ".join(x for x in (exp.get("start_date") or exp.get("startDate"), exp.get("end_date") or exp.get("endDate")) if x)
        bullets = [str(b).strip() for b in (exp.get("bullets") or exp.get("responsibilities") or []) if str(b).strip()]
        header = " | ".join(x for x in (title, company, dates) if x)
        body = f"{header}. " + " ".join(bullets) if bullets else header
        _add("experience", body, exp.get("source_page") or idx, header or f"Experience #{idx}")

    for idx, proj in enumerate(data.get("projects") or [], start=1):
        if not isinstance(proj, dict):
            continue
        name = str(proj.get("name") or proj.get("title") or "").strip()
        techs = ", ".join(str(t) for t in (proj.get("technologies") or proj.get("tech_stack") or proj.get("techStack") or []))
        bullets = [str(b).strip() for b in (proj.get("bullets") or proj.get("highlights") or []) if str(b).strip()]
        desc = str(proj.get("description") or "").strip()
        parts = [p for p in (name, f"Tech: {techs}" if techs else "", desc, " ".join(bullets)) if p]
        _add("projects", " | ".join(parts), proj.get("source_page") or 1, name or f"Project #{idx}")

    for idx, ed in enumerate(data.get("education") or [], start=1):
        if not isinstance(ed, dict):
            continue
        deg = str(ed.get("degree") or "").strip()
        inst = str(ed.get("institution") or "").strip()
        yr = str(ed.get("year") or ed.get("endDate") or "").strip()
        gpa = str(ed.get("gpa") or ed.get("cgpa") or "").strip()
        body = " | ".join(x for x in (deg, inst, yr, f"GPA {gpa}" if gpa else "") if x)
        _add("education", body, ed.get("source_page") or 1, deg or inst or f"Education #{idx}")

    certs = [str(c.get("name") if isinstance(c, dict) else c).strip() for c in (data.get("certifications") or [])]
    certs = [c for c in certs if c]
    if certs:
        _add("certifications", " | ".join(certs), 1, "Certifications")

    return units


def retrieve_resume_evidence(
    resume: Dict[str, Any],
    query: str,
    *,
    top_k: int = 4,
    k1: float = 1.5,
    b: float = 0.75,
) -> List[Dict[str, Any]]:
    """Retrieve the top-K most relevant source-grounded resume units using BM25."""
    units = build_evidence_units(resume)
    q_tokens = _tokenize(query)
    if not units or not q_tokens:
        return []

    doc_tokens = [_tokenize(u["text"]) for u in units]
    doc_lens = [len(dt) for dt in doc_tokens]
    avgdl = sum(doc_lens) / max(1, len(doc_lens))
    n_docs = len(units)

    df: Counter[str] = Counter()
    for dt in doc_tokens:
        for tok in set(dt):
            df[tok] += 1

    scored: List[Dict[str, Any]] = []
    for unit, dt, dl in zip(units, doc_tokens, doc_lens):
        tf = Counter(dt)
        score = 0.0
        matched: List[str] = []
        for qt in set(q_tokens):
            if tf[qt] <= 0:
                continue
            matched.append(qt)
            idf = math.log(1.0 + (n_docs - df[qt] + 0.5) / (df[qt] + 0.5))
            denom = tf[qt] + k1 * (1.0 - b + b * (dl / max(1.0, avgdl)))
            score += idf * ((tf[qt] * (k1 + 1.0)) / max(1e-6, denom))
        if score > 0:
            scored.append({
                **unit,
                "score": round(score, 4),
                "matched_terms": sorted(matched),
            })

    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored[: max(1, top_k)]
