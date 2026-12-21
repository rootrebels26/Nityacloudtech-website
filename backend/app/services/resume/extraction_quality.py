"""Separate, evidence-backed quality evaluation layer for extracted resumes.

Produces deterministic ``VERIFIED``, ``NEEDS_REVIEW``, and ``UNRESOLVED`` statuses
without trusting model self-reported confidence and without deleting source data.
"""
from __future__ import annotations

import re
from typing import Any, Dict, List, Literal, Optional

QualityStatus = Literal["VERIFIED", "NEEDS_REVIEW", "UNRESOLVED"]


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def evaluate_extraction_quality(
    profile: Dict[str, Any],
    raw_text: str,
    graph_contradictions: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Audit canonical profile completeness, duplicates, associations, and grounding."""
    data = profile if isinstance(profile, dict) else {}
    contact = data.get("contact") or {}
    low_raw = (raw_text or "").lower()
    issues: List[Dict[str, str]] = []

    if not (data.get("name") or "").strip():
        issues.append({"code": "MISSING_NAME", "severity": "high", "message": "Candidate name is missing."})
    if not (contact.get("email") or contact.get("phone")):
        issues.append({"code": "MISSING_CONTACT", "severity": "high", "message": "Neither email nor phone was found."})

    # Duplicate project check
    proj_keys = [_norm(p.get("name") or p.get("title") or "") for p in (data.get("projects") or []) if isinstance(p, dict)]
    proj_keys = [k for k in proj_keys if k]
    dup_projects = len(proj_keys) - len(set(proj_keys))
    if dup_projects > 0:
        issues.append({
            "code": "DUPLICATE_PROJECTS",
            "severity": "medium",
            "message": f"Detected {dup_projects} duplicate project title(s).",
        })

    # Employer-grounding check & missing company/title association
    ungrounded_employers = 0
    incomplete_exp = 0
    for exp in data.get("experience") or []:
        if not isinstance(exp, dict):
            continue
        comp = str(exp.get("company") or "").strip()
        title = str(exp.get("title") or exp.get("position") or "").strip()
        if not comp or not title:
            incomplete_exp += 1
        if comp and low_raw and comp.lower() not in low_raw:
            toks = [t for t in re.findall(r"[a-z0-9]{3,}", comp.lower())]
            if toks and not any(t in low_raw for t in toks):
                ungrounded_employers += 1
    if ungrounded_employers > 0:
        issues.append({
            "code": "UNGROUNDED_EMPLOYER",
            "severity": "critical",
            "message": f"{ungrounded_employers} employer name(s) not grounded in source text.",
        })
    if incomplete_exp > 0:
        issues.append({
            "code": "INCOMPLETE_EXPERIENCE",
            "severity": "medium",
            "message": f"{incomplete_exp} experience entry(ies) missing employer or designation.",
        })

    # Conflicts flagged by Gemma Vision hybrid merge
    conflicts = data.get("field_conflicts") or []
    if conflicts:
        issues.append({
            "code": "VISION_CONFLICTS",
            "severity": "low",
            "message": f"{len(conflicts)} native-vs-vision disagreement(s) preserved for review.",
        })

    # Knowledge-graph date/relationship contradictions
    contradictions = list(graph_contradictions or [])
    if contradictions:
        high_sev = sum(1 for c in contradictions if c.get("severity") == "high")
        issues.append({
            "code": "GRAPH_CONTRADICTIONS",
            "severity": "high" if high_sev else "medium",
            "message": f"{len(contradictions)} extracted relationship contradiction(s) (e.g. date order/overlap) flagged for review.",
        })

    # Overall status decision
    has_critical = any(i["severity"] == "critical" for i in issues)
    has_high = any(i["severity"] == "high" for i in issues)
    if has_critical or (has_high and not (data.get("experience") or data.get("projects"))):
        status: QualityStatus = "UNRESOLVED"
    elif issues:
        status = "NEEDS_REVIEW"
    else:
        status = "VERIFIED"

    return {
        "quality_status": status,
        "issue_count": len(issues),
        "duplicate_projects": dup_projects,
        "ungrounded_employers": ungrounded_employers,
        "incomplete_experience": incomplete_exp,
        "vision_conflicts": len(conflicts),
        "graph_contradictions": len(contradictions),
        "issues": issues,
    }
