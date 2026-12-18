"""Shared, layout-aware resume extraction engine for AI Resume Builder & AI Interviewer.

Unifies ``DocumentExtractor`` + ``parse_resume_document_pipeline`` (Resume Studio)
with ``app.services.resume.extract`` / ``parse`` so both products consume the
exact same canonical candidate profile, project inventory, evidence, and status.
"""
from __future__ import annotations

import asyncio
from pathlib import Path
import re
import tempfile
from typing import Any, Dict, List, Optional

from app.services.resume.extract import detect_kind, extract as simple_extract
from app.services.resume.parse import parse_resume as simple_parse_resume
from app.services.resume_studio.document_extractor import DocumentExtractor
from app.services.resume_studio.resume_parser import parse_resume_document_pipeline

_LANG_SET = {
    "python", "java", "c", "c++", "c#", "javascript", "typescript", "go", "golang",
    "rust", "kotlin", "swift", "ruby", "php", "scala", "r", "sql", "bash", "lua",
}
_FRAMEWORK_SET = {
    "fastapi", "django", "flask", "react", "next.js", "nextjs", "angular", "vue",
    "spring", "spring boot", "express", "node.js", "nodejs", "pytorch", "tensorflow",
    "langchain", "langgraph", "streamlit", "dbt", "airflow", "spark", "pyspark",
}
_DB_SET = {
    "mysql", "postgresql", "postgres", "sqlite", "mongodb", "redis", "duckdb",
    "snowflake", "bigquery", "onelake", "delta lake", "qdrant", "faiss", "pinecone",
}


def _categorize_techs(techs: List[str]) -> Dict[str, List[str]]:
    langs, frameworks, dbs, tools = [], [], [], []
    for t in techs:
        low = t.strip().lower()
        if not low:
            continue
        if low in _LANG_SET:
            langs.append(t)
        elif low in _FRAMEWORK_SET:
            frameworks.append(t)
        elif low in _DB_SET:
            dbs.append(t)
        else:
            tools.append(t)
    return {
        "programming_languages": langs,
        "frameworks": frameworks,
        "databases": dbs,
        "tools": tools,
    }


def _norm_key(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (name or "").lower()).strip()


def _merge_projects(studio_projects: List[dict], simple_projects: List[dict]) -> List[dict]:
    """Merge projects from both stages without dropping or duplicating any project."""
    merged: List[dict] = []
    seen_keys: List[str] = []

    def _add(item: dict, idx_num: int) -> None:
        title = str(item.get("name") or item.get("title") or "").strip()
        if not title:
            return
        key = _norm_key(title)
        if not key:
            return
        # Check if an existing project matches by exact or substring containment
        for existing_idx, ex_key in enumerate(seen_keys):
            if key == ex_key or (len(key) >= 8 and (key in ex_key or ex_key in key)):
                # Enrich existing record with any missing tech/bullets/urls
                ex = merged[existing_idx]
                for t in (item.get("technologies") or item.get("tech_stack") or []):
                    if t and t.lower() not in {x.lower() for x in ex["tech_stack"]}:
                        ex["tech_stack"].append(t)
                        ex["technologies"].append(t)
                for b in (item.get("bullets") or item.get("highlights") or []):
                    if b and b not in ex["bullets"]:
                        ex["bullets"].append(b)
                        ex["responsibilities"].append(b)
                if not ex["github_url"] and (item.get("github_url") or item.get("githubUrl")):
                    ex["github_url"] = item.get("github_url") or item.get("githubUrl") or ""
                if not ex["demo_url"] and (item.get("demo_url") or item.get("liveUrl")):
                    ex["demo_url"] = item.get("demo_url") or item.get("liveUrl") or ""
                if not ex["description"] and item.get("description"):
                    ex["description"] = str(item.get("description") or "")[:400]
                return

        techs: List[str] = []
        seen_t = set()
        for t in (item.get("technologies") or item.get("tech_stack") or []):
            ts = str(t).strip()
            if ts and ts.lower() not in seen_t:
                seen_t.add(ts.lower())
                techs.append(ts)
        bullets = [
            str(b).strip()
            for b in (item.get("bullets") or item.get("highlights") or item.get("responsibilities") or [])
            if str(b).strip()
        ]
        cats = _categorize_techs(techs)
        desc = str(item.get("description") or (bullets[0] if bullets else "")).strip()[:400]
        github_url = str(item.get("github_url") or item.get("githubUrl") or "").strip()
        demo_url = str(item.get("demo_url") or item.get("liveUrl") or "").strip()
        metrics = list(item.get("metrics") or [])
        conf = float(item.get("extraction_confidence") or (0.92 if (techs or bullets) else 0.75))

        seen_keys.append(key)
        merged.append(
            {
                "project_id": item.get("project_id") or f"proj_{idx_num}",
                "name": title[:160],
                "title": title[:160],
                "category": str(item.get("category") or "").strip(),
                "description": desc,
                "role": str(item.get("role") or "").strip(),
                "responsibilities": bullets,
                "bullets": bullets,
                "technologies": techs,
                "tech_stack": techs,
                **cats,
                "metrics": metrics,
                "start_date": str(item.get("start_date") or item.get("startDate") or "").strip(),
                "end_date": str(item.get("end_date") or item.get("endDate") or "").strip(),
                "github_url": github_url,
                "demo_url": demo_url,
                "source_evidence": str(item.get("source_evidence") or f"{title}: {desc}"[:240]),
                "extraction_confidence": conf,
            }
        )

    for idx, p in enumerate(studio_projects, start=1):
        _add(p, idx)
    for idx, p in enumerate(simple_projects, start=len(merged) + 1):
        _add(p, idx)
    return merged


def _run_coro(coro):
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)
    # If already inside an event loop, run in a worker thread
    import concurrent.futures
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as ex:
        return ex.submit(asyncio.run, coro).result()


async def extract_unified_resume_async(filename: str, content: bytes) -> Dict[str, Any]:
    """Run the shared layout-aware extraction pipeline asynchronously."""
    clean_name = (filename or "resume.pdf").strip()
    if not content:
        return {
            "extraction_status": "failed",
            "kind": "empty",
            "raw_text": "",
            "warnings": ["Uploaded file is empty."],
            "profile": {},
            "studio_data": {},
        }
    kind = detect_kind(clean_name, content)
    if kind not in ("pdf", "docx"):
        return {
            "extraction_status": "unsupported",
            "kind": kind,
            "raw_text": "",
            "warnings": [f"Unsupported or mismatched file type: {kind}"],
            "profile": {},
            "studio_data": {},
        }

    suffix = f".{kind}"
    tmp_path: Optional[Path] = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
            tmp_path = Path(tmp.name)

        ext_meta = DocumentExtractor.extract_document(str(tmp_path), filename=clean_name)
        raw_text = str(ext_meta.get("text") or "")
        warnings = list(ext_meta.get("warnings") or [])
        ocr_used = False

        # Fallback to simple_extract (which includes Tesseract OCR fallback for scanned PDFs) if empty
        if not raw_text.strip():
            s_ext = simple_extract(clean_name, content)
            warnings.extend(s_ext.warnings)
            if s_ext.text.strip():
                raw_text = s_ext.text
                ocr_used = s_ext.ocr_used

        if not raw_text.strip():
            return {
                "extraction_status": "failed",
                "kind": kind,
                "raw_text": "",
                "pages": int(ext_meta.get("page_count") or 1),
                "ocr_used": ocr_used,
                "warnings": warnings or ["No readable text could be extracted."],
                "profile": {},
                "studio_data": {},
            }

        resume_data, validation = await parse_resume_document_pipeline(raw_text, ext_meta)
        studio_dump = resume_data.model_dump()
        simple_parsed = simple_parse_resume(raw_text)

        merged_projects = _merge_projects(
            studio_dump.get("projects") or [],
            simple_parsed.get("projects") or [],
        )

        # Merge skills cleanly without duplication
        skills: List[str] = []
        seen_sk = set()
        for cat in (studio_dump.get("skills") or []):
            for s in (cat.get("items") or []):
                sv = str(s).strip()
                if sv and sv.lower() not in seen_sk:
                    seen_sk.add(sv.lower())
                    skills.append(sv)
        for s in (simple_parsed.get("skills") or []):
            sv = str(s).strip()
            if sv and sv.lower() not in seen_sk:
                seen_sk.add(sv.lower())
                skills.append(sv)

        pinfo = studio_dump.get("personalInfo") or {}
        s_contact = simple_parsed.get("contact") or {}
        contact = {
            "email": pinfo.get("email") or s_contact.get("email") or "",
            "phone": pinfo.get("phone") or s_contact.get("phone") or "",
            "location": pinfo.get("location") or s_contact.get("location") or "",
            "linkedin": pinfo.get("linkedin") or s_contact.get("linkedin") or "",
            "github": pinfo.get("github") or s_contact.get("github") or "",
            "website": pinfo.get("website") or pinfo.get("portfolio") or s_contact.get("website") or "",
        }

        experience = []
        for exp in (studio_dump.get("experience") or []):
            experience.append({
                "title": exp.get("position") or "",
                "company": exp.get("company") or "",
                "start_date": exp.get("startDate") or "",
                "end_date": exp.get("endDate") or "",
                "bullets": list(exp.get("responsibilities") or []) + list(exp.get("achievements") or []),
            })
        if not experience:
            experience = list(simple_parsed.get("experience") or [])

        education = []
        for edu in (studio_dump.get("education") or []):
            education.append({
                "institution": edu.get("institution") or "",
                "degree": edu.get("degree") or "",
                "field_of_study": edu.get("fieldOfStudy") or "",
                "year": " - ".join(x for x in [edu.get("startDate"), edu.get("endDate")] if x),
                "gpa": edu.get("cgpa") or "",
            })
        if not education:
            education = list(simple_parsed.get("education") or [])

        certifications = [
            c.get("name") or "" for c in (studio_dump.get("certifications") or []) if c.get("name")
        ] or list(simple_parsed.get("certifications") or [])

        val_warnings = list(validation.get("warnings") or [])
        all_warnings = warnings + [str(w.get("message") if isinstance(w, dict) else w) for w in val_warnings]
        status = "partial" if (ext_meta.get("is_scanned") and not ocr_used) or len(all_warnings) > 4 else "complete"

        profile = {
            "name": pinfo.get("fullName") or simple_parsed.get("name") or "",
            "headline": pinfo.get("professionalTitle") or pinfo.get("headline") or simple_parsed.get("headline") or "",
            "summary": studio_dump.get("summary") or simple_parsed.get("summary") or "",
            "contact": contact,
            "experience": experience,
            "internships": studio_dump.get("internships") or [],
            "projects": merged_projects,
            "project_count": len(merged_projects),
            "skills": skills[:80],
            "education": education,
            "certifications": certifications,
            "achievements": [a.get("title") or a.get("description") or "" for a in (studio_dump.get("achievements") or [])] or list(simple_parsed.get("achievements") or []),
            "extraction_status": status,
            "layout_type": ext_meta.get("layout") or "single_column",
            "page_count": int(ext_meta.get("page_count") or 1),
            "field_evidence": studio_dump.get("fieldEvidence") or [],
            "confidence": validation.get("confidence", 0.85),
            "detected_sections": (studio_dump.get("extractionReport") or {}).get("detectedSections") or simple_parsed.get("detected_sections") or [],
            "missing_sections": simple_parsed.get("missing_sections") or [],
            "warnings": all_warnings[:15],
        }

        return {
            "extraction_status": status,
            "kind": kind,
            "raw_text": raw_text,
            "pages": int(ext_meta.get("page_count") or 1),
            "ocr_used": ocr_used,
            "warnings": all_warnings[:15],
            "profile": profile,
            "studio_data": studio_dump,
            "validation": validation,
        }
    finally:
        if tmp_path is not None:
            try:
                tmp_path.unlink(missing_ok=True)
            except OSError:
                pass


def extract_unified_resume(filename: str, content: bytes) -> Dict[str, Any]:
    """Synchronous wrapper around ``extract_unified_resume_async``."""
    return _run_coro(extract_unified_resume_async(filename, content))
