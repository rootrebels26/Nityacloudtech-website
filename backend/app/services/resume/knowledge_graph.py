"""Typed, MySQL-JSON-compatible Resume Knowledge Graph builder.

Models explicit candidate relationships using stable SHA-1 node IDs and
source evidence without requiring Neo4j or an external graph database:
    Person -> EMPLOYED_BY -> Employer
    Person -> HELD_POSITION -> Position -> AT_EMPLOYER -> Employer
    Position -> DURING_PERIOD -> EmploymentPeriod
    Position -> PERFORMED -> Responsibility
    Person -> BUILT -> Project -> USED_SKILL -> Skill
    Person -> STUDIED_AT -> Institution / Education
    Person -> HOLDS_CERTIFICATION -> Certification
"""
from __future__ import annotations

import hashlib
import re
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

NodeType = Literal[
    "Person", "Contact", "Employer", "Position", "EmploymentPeriod",
    "Location", "Responsibility", "Project", "Skill", "Education",
    "Institution", "Certification", "Achievement",
]
EdgeType = Literal[
    "HAS_CONTACT", "LOCATED_AT", "EMPLOYED_BY", "HELD_POSITION", "AT_EMPLOYER",
    "DURING_PERIOD", "PERFORMED", "BUILT", "USED_SKILL", "HAS_SKILL",
    "HAS_EDUCATION", "STUDIED_AT", "HOLDS_CERTIFICATION", "EARNED_ACHIEVEMENT",
]


def _stable_id(node_type: str, key: str) -> str:
    digest = hashlib.sha1(f"{node_type}:{(key or '').strip().lower()}".encode("utf-8")).hexdigest()[:12]
    return f"{node_type.lower()}_{digest}"


class GraphNode(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    type: NodeType
    label: str
    properties: Dict[str, Any] = Field(default_factory=dict)
    source_page: Optional[int] = None
    source_evidence: str = ""


class GraphEdge(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    source: str
    target: str
    relation: EdgeType
    relation_kind: Literal["extracted", "inferred"] = "extracted"
    source_evidence: str = ""


class ResumeKnowledgeGraph(BaseModel):
    model_config = ConfigDict(extra="ignore")
    graph_version: str = "1.1.0"
    nodes: List[GraphNode] = Field(default_factory=list)
    edges: List[GraphEdge] = Field(default_factory=list)
    contradictions: List[Dict[str, Any]] = Field(default_factory=list)


def _detect_contradictions(data: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Deterministic date/relationship contradiction checks on extracted experience."""
    out: List[Dict[str, Any]] = []
    year_re = re.compile(r"(19|20)\d{2}")

    def _year(s: str) -> Optional[int]:
        m = year_re.search(s or "")
        return int(m.group(0)) if m else None

    by_employer: Dict[str, List[Dict[str, Any]]] = {}
    for idx, exp in enumerate(data.get("experience") or [], start=1):
        if not isinstance(exp, dict):
            continue
        comp = str(exp.get("company") or "").strip()
        start = str(exp.get("start_date") or exp.get("startDate") or "").strip()
        end = str(exp.get("end_date") or exp.get("endDate") or "").strip()
        sy, ey = _year(start), _year(end)
        if sy and ey and ey < sy:
            out.append({
                "code": "END_BEFORE_START",
                "severity": "high",
                "experience_index": idx,
                "company": comp,
                "message": f"Position #{idx} ({comp or 'unknown'}): end year {ey} precedes start year {sy}.",
            })
        if comp:
            by_employer.setdefault(comp.lower(), []).append({"idx": idx, "start": sy, "end": ey})
    for comp, positions in by_employer.items():
        if len(positions) < 2:
            continue
        for i in range(len(positions)):
            for j in range(i + 1, len(positions)):
                a, b = positions[i], positions[j]
                if not a["start"] or not b["start"]:
                    continue
                # Overlap when both have bounded ranges that intersect
                a_end = a["end"] or 9999
                b_end = b["end"] or 9999
                if a["start"] <= b_end and b["start"] <= a_end and a["start"] != b["start"]:
                    out.append({
                        "code": "OVERLAPPING_EMPLOYMENT",
                        "severity": "medium",
                        "company": comp,
                        "experience_indices": [a["idx"], b["idx"]],
                        "message": f"Overlapping periods for positions #{a['idx']} and #{b['idx']} at {comp}.",
                    })
    return out


def build_resume_knowledge_graph(profile: Dict[str, Any]) -> ResumeKnowledgeGraph:
    """Convert a canonical resume profile into a typed, evidence-backed entity graph."""
    data = profile if isinstance(profile, dict) else {}
    nodes: Dict[str, GraphNode] = {}
    edges: Dict[str, GraphEdge] = {}

    def _add_node(ntype: NodeType, key: str, label: str, props: Optional[Dict[str, Any]] = None,
                  page: Optional[int] = None, evidence: str = "") -> str:
        nid = _stable_id(ntype, key)
        if nid not in nodes:
            nodes[nid] = GraphNode(
                id=nid, type=ntype, label=label[:160],
                properties=props or {}, source_page=page, source_evidence=evidence[:220],
            )
        return nid

    def _add_edge(src: str, tgt: str, rel: EdgeType, evidence: str = "",
                  relation_kind: Literal["extracted", "inferred"] = "extracted") -> None:
        eid = _stable_id("edge", f"{src}->{rel}->{tgt}")
        if eid not in edges:
            edges[eid] = GraphEdge(
                id=eid, source=src, target=tgt, relation=rel,
                relation_kind=relation_kind, source_evidence=evidence[:200],
            )

    pname = str(data.get("name") or "Candidate").strip()
    person_id = _add_node("Person", pname, pname, {"headline": data.get("headline") or ""}, page=1, evidence=pname)

    contact = data.get("contact") or {}
    if isinstance(contact, dict):
        if contact.get("email") or contact.get("phone"):
            cid = _add_node("Contact", contact.get("email") or contact.get("phone"),
                            contact.get("email") or contact.get("phone"), contact, page=1)
            _add_edge(person_id, cid, "HAS_CONTACT")
        if contact.get("location"):
            lid = _add_node("Location", contact["location"], contact["location"], page=1)
            _add_edge(person_id, lid, "LOCATED_AT")

    for sk in data.get("skills") or []:
        if isinstance(sk, str) and sk.strip():
            sid = _add_node("Skill", sk, sk.strip(), page=1, evidence=sk.strip())
            _add_edge(person_id, sid, "HAS_SKILL")

    for idx, exp in enumerate(data.get("experience") or [], start=1):
        if not isinstance(exp, dict):
            continue
        comp = str(exp.get("company") or "").strip()
        title = str(exp.get("title") or exp.get("position") or "").strip()
        start = str(exp.get("start_date") or exp.get("startDate") or "").strip()
        end = str(exp.get("end_date") or exp.get("endDate") or "").strip()
        page = exp.get("source_page") or 1
        ev = f"{title} | {comp} | {start} - {end}".strip(" |-")

        pos_id = _add_node("Position", f"{comp}:{title}:{start}:{idx}", title or "Role",
                           {"start_date": start, "end_date": end}, page=page, evidence=ev)
        _add_edge(person_id, pos_id, "HELD_POSITION", evidence=ev)

        if comp:
            emp_id = _add_node("Employer", comp, comp, page=page, evidence=comp)
            _add_edge(person_id, emp_id, "EMPLOYED_BY", evidence=ev)
            _add_edge(pos_id, emp_id, "AT_EMPLOYER", evidence=ev)

        if start or end:
            per_label = f"{start} - {end}".strip(" -")
            per_id = _add_node("EmploymentPeriod", f"{pos_id}:{per_label}", per_label,
                               {"start_date": start, "end_date": end}, page=page, evidence=per_label)
            # Period node is derived from separate date fields -> inferred relationship
            _add_edge(pos_id, per_id, "DURING_PERIOD", relation_kind="inferred")

        for b_idx, bullet in enumerate(exp.get("bullets") or exp.get("responsibilities") or [], start=1):
            bs = str(bullet).strip()
            if bs:
                rid = _add_node("Responsibility", f"{pos_id}:b{b_idx}:{bs[:40]}", bs[:120],
                                {"text": bs}, page=page, evidence=bs)
                _add_edge(pos_id, rid, "PERFORMED", evidence=bs)

    for idx, proj in enumerate(data.get("projects") or [], start=1):
        if not isinstance(proj, dict):
            continue
        pr_name = str(proj.get("name") or proj.get("title") or "").strip()
        if not pr_name:
            continue
        pr_id = _add_node("Project", f"{idx}:{pr_name}", pr_name,
                          {"description": proj.get("description") or ""}, page=proj.get("source_page") or 1, evidence=pr_name)
        _add_edge(person_id, pr_id, "BUILT", evidence=pr_name)
        for tech in proj.get("technologies") or proj.get("tech_stack") or []:
            ts = str(tech).strip()
            if ts:
                sid = _add_node("Skill", ts, ts, page=1, evidence=ts)
                _add_edge(pr_id, sid, "USED_SKILL", evidence=f"{pr_name}: {ts}")

    for idx, ed in enumerate(data.get("education") or [], start=1):
        if not isinstance(ed, dict):
            continue
        inst = str(ed.get("institution") or "").strip()
        deg = str(ed.get("degree") or "").strip()
        yr = str(ed.get("year") or ed.get("endDate") or "").strip()
        ed_id = _add_node("Education", f"{idx}:{deg}:{inst}:{yr}", deg or inst or "Education",
                          {"year": yr, "gpa": ed.get("gpa") or ""}, page=ed.get("source_page") or 1)
        _add_edge(person_id, ed_id, "HAS_EDUCATION")
        if inst:
            iid = _add_node("Institution", inst, inst, page=ed.get("source_page") or 1, evidence=inst)
            _add_edge(ed_id, iid, "STUDIED_AT")

    for cert in data.get("certifications") or []:
        cs = str(cert.get("name") if isinstance(cert, dict) else cert).strip()
        if cs:
            cid = _add_node("Certification", cs, cs, page=1, evidence=cs)
            _add_edge(person_id, cid, "HOLDS_CERTIFICATION")

    return ResumeKnowledgeGraph(
        nodes=list(nodes.values()),
        edges=list(edges.values()),
        contradictions=_detect_contradictions(data),
    )
