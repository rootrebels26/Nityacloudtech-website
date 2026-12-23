"""Shared, layout-aware resume extraction engine for AI Resume Builder & AI Interviewer.

Unifies ``DocumentExtractor`` + ``parse_resume_document_pipeline`` (Resume Studio)
with ``app.services.resume.extract`` / ``parse`` so both products consume the
exact same canonical candidate profile, project inventory, evidence, and status.
"""
from __future__ import annotations

import asyncio
import copy
import hashlib
from pathlib import Path
import re
import tempfile
from typing import Any, Dict, List, Optional

from app.core.config import settings
from app.services.ai import AIProviderError, extract_json, get_provider
from app.services.ai.cache_service import ai_cache
from app.services.resume.extract import detect_kind, extract as simple_extract
from app.services.resume.ocr import extract_image_bytes_with_ocr, extract_pdf_pages_with_ocr
from app.services.resume.parse import parse_resume as simple_parse_resume
from app.services.resume.schema import (
    ENGINE_VERSION,
    SCHEMA_VERSION,
    CanonicalResumeProfile,
    build_field_provenance,
)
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


_CLOUD_SET = {"aws", "azure", "gcp", "docker", "kubernetes", "terraform", "vercel", "render", "heroku", "nginx", "ci/cd", "github actions"}
_API_HINTS = ("rest", "restful", "graphql", "grpc", "webhook", "websocket", "openapi", "razorpay", "stripe", "endpoint")
_ARCH_HINTS = ("microservice", "microservices", "monolith", "event-driven", "serverless", "lakehouse", "medallion", "rag", "pipeline", "client-server", "distributed", "async")
_MODEL_HINTS = ("bert", "transformer", "llm", "gemma", "gpt", "llama", "xgboost", "random forest", "logistic regression", "k-means", "collaborative filtering", "bm25", "faiss", "neural", "cnn", "lstm")
_TEST_HINTS = ("pytest", "jest", "playwright", "unit test", "integration test", "e2e", "tdd")


_FRONTEND_SET = {"react", "next.js", "nextjs", "vue", "vue.js", "angular", "svelte", "html", "css", "tailwind", "tailwindcss", "bootstrap", "vite", "typescript", "javascript", "streamlit"}
_BACKEND_SET = {"python", "fastapi", "django", "flask", "node.js", "nodejs", "express", "spring", "spring boot", "go", "golang", "java", "rust", "c#", "php", "ruby", "celery", "graphql", "grpc"}
_AUTH_HINTS = ("jwt", "oauth", "oauth2", "sso", "rbac", "session", "bcrypt", "saml", "passkey", "authentication", "authorization")
_DATA_PROC_HINTS = ("etl", "elt", "preprocessing", "feature engineering", "chunking", "embedding", "tokenization", "normalization", "streaming", "ingestion", "cleaning")


def _extract_project_depth_fields(
    title: str, bullets: List[str], desc: str, techs: List[str]
) -> Dict[str, Any]:
    """Deterministically extract deep project attributes from actual text in <1ms (zero hallucination)."""
    blob_parts = [title, desc] + list(bullets)
    blob = " ".join(p for p in blob_parts if p).strip()
    low = blob.lower()
    tech_low = {t.lower() for t in techs}

    cloud_platforms = [t for t in techs if t.lower() in _CLOUD_SET]
    frontend_technologies = [t for t in techs if t.lower() in _FRONTEND_SET]
    backend_technologies = [t for t in techs if t.lower() in _BACKEND_SET]
    apis = [h for h in _API_HINTS if re.search(rf"\b{re.escape(h)}\b", low)]
    authentication = [h for h in _AUTH_HINTS if re.search(rf"\b{re.escape(h)}\b", low)]
    architecture = [h for h in _ARCH_HINTS if re.search(rf"\b{re.escape(h)}\b", low)]
    models_algorithms = [
        h for h in _MODEL_HINTS
        if re.search(rf"\b{re.escape(h)}\b", low) or h in tech_low
    ]
    data_processing = [h for h in _DATA_PROC_HINTS if re.search(rf"\b{re.escape(h)}\b", low)]
    testing_tools = [h for h in _TEST_HINTS if re.search(rf"\b{re.escape(h)}\b", low) or h in tech_low]

    dataset_mentions: List[str] = []
    technical_challenges: List[str] = []
    solutions: List[str] = []
    features: List[str] = []
    problem_statement = ""

    for sent in bullets + ([desc] if desc else []):
        s_clean = sent.strip()
        if not s_clean:
            continue
        if re.search(r"\b(?:dataset|corpus|samples|records|rows|events|tables|documents)\b", s_clean, re.I):
            dataset_mentions.append(s_clean[:160])
        if re.search(r"\b(?:challenge|bottleneck|latency|drift|fail(?:ure)?|overflow|deadlock|rate limit)\b", s_clean, re.I):
            technical_challenges.append(s_clean[:180])
        if re.search(r"\b(?:solved|resolved|mitigated|eliminated|reduced|fixed|prevented)\b", s_clean, re.I):
            solutions.append(s_clean[:180])
        if not problem_statement and re.search(r"\b(?:problem|challenge|bottleneck|prevent|reduce|detect|solve|eliminate|latency|drift|fraud)\b", s_clean, re.I):
            problem_statement = s_clean[:240]
        if len(features) < 6 and s_clean not in features and re.search(r"\b(?:built|implemented|created|added|supported|enabled|designed|developed)\b", s_clean, re.I):
            features.append(s_clean[:160])

    return {
        "problem_statement": problem_statement,
        "frontend_technologies": frontend_technologies[:8],
        "backend_technologies": backend_technologies[:8],
        "authentication": authentication[:6],
        "architecture": architecture[:6],
        "apis": apis[:6],
        "cloud_platforms": cloud_platforms[:6],
        "models_algorithms": models_algorithms[:8],
        "datasets": dataset_mentions[:3],
        "data_processing": data_processing[:6],
        "features": features[:6],
        "technical_challenges": technical_challenges[:4],
        "solutions": solutions[:4],
        "deployment": cloud_platforms[:6],
        "testing": testing_tools[:4],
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
        if not title or re.match(
            r"^(?:github|gitlab|bitbucket|repo|repository|live(?:\s+demo|\s+url|\s+link)?|demo|website|public\s+(?:url|link)|url|link)\s*[:\-–|]|^(?:https?://|github\.com/)",
            title,
            re.IGNORECASE,
        ):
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
            ts = re.sub(r"(?:\s+(?:live\s*demo|github|demo|repo|repository))+$", "", str(t).strip(), flags=re.I).strip()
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
        depth = _extract_project_depth_fields(title, bullets, desc, techs)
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
                **depth,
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


def _needs_llm_enrichment(profile: Dict[str, Any], raw_text: str) -> bool:
    low = (raw_text or "").lower()
    if not profile.get("name") or not profile.get("skills"):
        return True
    if not profile.get("headline") and len([l for l in (raw_text or "").splitlines() if l.strip()]) >= 3:
        return True
    if not profile.get("projects") and any(k in low for k in ("project", "built ", "developed ", "github.com")):
        return True
    exp_list = profile.get("experience") or []
    if not exp_list and any(k in low for k in ("work experience", "professional experience", "employment", "worked at")):
        return True
    if any(not e.get("title") or not e.get("company") for e in exp_list):
        return True
    if not profile.get("education") and any(k in low for k in ("education", "university", "college", "b.tech", "m.sc", "bachelor", "master")):
        return True
    if any(not p.get("technologies") and not p.get("description") for p in (profile.get("projects") or [])):
        return True
    return False


def _chunk_resume_text(text: str, chunk_size: int = 4500, overlap: int = 300, max_chunks: int = 8) -> List[str]:
    """Split long multi-page resumes into overlapping windows so late-page projects are never truncated."""
    if not text:
        return []
    if len(text) <= chunk_size:
        return [text]
    chunks: List[str] = []
    start = 0
    while start < len(text) and len(chunks) < max_chunks:
        end = min(len(text), start + chunk_size)
        chunks.append(text[start:end])
        if end >= len(text):
            break
        start = max(start + 1, end - overlap)
    return chunks


def _chunk_coverage(text: str, chunk_size: int = 4500, overlap: int = 300, max_chunks: int = 8) -> Dict[str, int]:
    """Report how many characters/chunks are covered by LLM enrichment (never silently truncate)."""
    if not text:
        return {"chunks_total": 0, "chunks_processed": 0, "unprocessed_chars": 0}
    step = max(1, chunk_size - overlap)
    total_chars = len(text)
    if total_chars <= chunk_size:
        return {"chunks_total": 1, "chunks_processed": 1, "unprocessed_chars": 0}
    chunks_total = 1 + (total_chars - chunk_size + step - 1) // step
    chunks_processed = min(chunks_total, max_chunks)
    covered_chars = chunk_size + (chunks_processed - 1) * step
    return {
        "chunks_total": chunks_total,
        "chunks_processed": chunks_processed,
        "unprocessed_chars": max(0, total_chars - covered_chars),
    }


def _is_grounded_in_text(value: str, raw_low: str) -> bool:
    tokens = [t for t in re.findall(r"[a-z0-9]{2,}", (value or "").lower())]
    return bool(tokens) and any(t in raw_low for t in tokens)


def _enrich_profile_with_llm(profile: Dict[str, Any], raw_text: str) -> tuple[Dict[str, Any], bool]:
    """Use configured Gemma LLM with overlapping chunking to fill missing depth, strictly grounded in raw_text."""
    if not settings.ai_configured or not _needs_llm_enrichment(profile, raw_text):
        return profile, False

    system = (
        "You are a universal layout-aware resume information extractor. Extract ONLY facts explicitly present in the resume text. "
        "NEVER invent employers, dates, CGPA, metrics, URLs, or technologies not written in the text. "
        "Handle any resume format (single-column, two-column, pipe-separated, table-based, OCR). "
        "Return a single valid JSON object matching this schema:\n"
        '{"name": "", "headline": "", "summary": "", '
        '"contact": {"email": "", "phone": "", "location": "", "linkedin": "", "github": "", "website": ""}, '
        '"skill_groups": [{"category": "", "items": [""]}], "skills": [""], '
        '"experience": [{"title": "", "company": "", "location": "", "start_date": "", "end_date": "", "bullets": [""]}], '
        '"education": [{"institution": "", "degree": "", "field_of_study": "", "year": "", "gpa": ""}], '
        '"projects": [{"name": "", "role": "", "description": "", "technologies": [""], "metrics": [""], "github_url": "", "live_url": ""}], '
        '"certifications": [""], "languages": [{"name": "", "proficiency": ""}]}'
    )
    chunks = _chunk_resume_text(raw_text, chunk_size=4500, overlap=300, max_chunks=8)
    combined_data: Dict[str, Any] = {
        "contact": {},
        "skill_groups": [],
        "skills": [],
        "experience": [],
        "education": [],
        "projects": [],
        "certifications": [],
        "languages": [],
    }
    any_ok = False
    for idx, ch in enumerate(chunks, start=1):
        user = f"Resume Text (part {idx}/{len(chunks)}):\n{ch}"
        try:
            res = get_provider().complete(system, user, temperature=0.05, max_tokens=1400, json_mode=True)
            part = extract_json(res.text)
        except (AIProviderError, Exception):
            break
        if not isinstance(part, dict) or not part:
            continue
        any_ok = True
        for k in ("name", "headline", "summary"):
            if not combined_data.get(k) and isinstance(part.get(k), str) and part[k].strip():
                combined_data[k] = part[k].strip()
        if isinstance(part.get("contact"), dict):
            for ck, cv in part["contact"].items():
                if not combined_data["contact"].get(ck) and isinstance(cv, str) and cv.strip():
                    combined_data["contact"][ck] = cv.strip()
        for list_key in ("skill_groups", "skills", "experience", "education", "projects", "certifications", "languages"):
            if isinstance(part.get(list_key), list):
                combined_data[list_key].extend(part[list_key])

    if not any_ok:
        return profile, False
    data = combined_data

    raw_low = raw_text.lower()
    enriched = copy.deepcopy(profile)

    if not enriched.get("name") and isinstance(data.get("name"), str):
        cand_name = data["name"].strip()
        if cand_name and cand_name.lower() in raw_low:
            enriched["name"] = cand_name[:120]

    if not enriched.get("headline") and isinstance(data.get("headline"), str):
        cand_hl = data["headline"].strip()
        if cand_hl and _is_grounded_in_text(cand_hl, raw_low):
            enriched["headline"] = cand_hl[:160]

    if not enriched.get("summary") and isinstance(data.get("summary"), str):
        cand_sum = data["summary"].strip()
        if cand_sum and _is_grounded_in_text(cand_sum, raw_low):
            enriched["summary"] = cand_sum[:800]

    # Ground-checked contact merge
    ec = enriched.setdefault("contact", {})
    for ck in ("email", "phone", "location", "linkedin", "github", "website"):
        cv = str((data.get("contact") or {}).get(ck) or "").strip()
        if not ec.get(ck) and cv and _is_grounded_in_text(cv, raw_low):
            ec[ck] = cv[:255]

    # Ground-checked skills merge
    seen_sk = {s.lower() for s in (enriched.get("skills") or [])}
    for s in (data.get("skills") or []):
        sv = str(s).strip()
        if sv and sv.lower() not in seen_sk and sv.lower() in raw_low:
            seen_sk.add(sv.lower())
            enriched.setdefault("skills", []).append(sv)
    for sg in (data.get("skill_groups") or []):
        if isinstance(sg, dict):
            for s in (sg.get("items") or []):
                sv = str(s).strip()
                if sv and sv.lower() not in seen_sk and sv.lower() in raw_low:
                    seen_sk.add(sv.lower())
                    enriched.setdefault("skills", []).append(sv)

    # Ground-checked experience repair & merge
    llm_exp = []
    for e in (data.get("experience") or []):
        if not isinstance(e, dict):
            continue
        title = str(e.get("title") or "").strip()
        company = str(e.get("company") or "").strip()
        if (title and not _is_grounded_in_text(title, raw_low)) or (company and not _is_grounded_in_text(company, raw_low)):
            continue
        if not title and not company:
            continue
        bullets = [str(b).strip() for b in (e.get("bullets") or []) if str(b).strip() and _is_grounded_in_text(str(b), raw_low)]
        llm_exp.append({
            "title": title[:160],
            "company": company[:160],
            "location": str(e.get("location") or "").strip()[:120],
            "start_date": str(e.get("start_date") or "").strip()[:40],
            "end_date": str(e.get("end_date") or "").strip()[:40],
            "bullets": bullets,
        })
    existing_exp = enriched.get("experience") or []
    if not existing_exp and llm_exp:
        enriched["experience"] = llm_exp
    elif existing_exp and llm_exp:
        for idx, ex in enumerate(existing_exp):
            if idx < len(llm_exp):
                if not ex.get("title") and llm_exp[idx].get("title"):
                    ex["title"] = llm_exp[idx]["title"]
                if not ex.get("company") and llm_exp[idx].get("company"):
                    ex["company"] = llm_exp[idx]["company"]
                if not ex.get("location") and llm_exp[idx].get("location"):
                    ex["location"] = llm_exp[idx]["location"]
                if not ex.get("bullets") and llm_exp[idx].get("bullets"):
                    ex["bullets"] = llm_exp[idx]["bullets"]

    # Ground-checked education merge
    if not (enriched.get("education") or []):
        llm_edu = []
        for ed in (data.get("education") or []):
            if not isinstance(ed, dict):
                continue
            inst = str(ed.get("institution") or "").strip()
            deg = str(ed.get("degree") or "").strip()
            if (inst and _is_grounded_in_text(inst, raw_low)) or (deg and _is_grounded_in_text(deg, raw_low)):
                llm_edu.append({
                    "institution": inst[:180],
                    "degree": deg[:160],
                    "field_of_study": str(ed.get("field_of_study") or "").strip()[:120],
                    "year": str(ed.get("year") or "").strip()[:40],
                    "gpa": str(ed.get("gpa") or "").strip()[:30],
                })
        if llm_edu:
            enriched["education"] = llm_edu

    # Ground-checked projects merge (reject any hallucinated project not grounded in raw_text)
    llm_projects: List[dict] = []
    for p in (data.get("projects") or []):
        if not isinstance(p, dict):
            continue
        pname = str(p.get("name") or "").strip()
        if not pname:
            continue
        name_tokens = [t for t in re.findall(r"[a-z0-9]{3,}", pname.lower())]
        if not name_tokens or not any(t in raw_low for t in name_tokens):
            continue
        grounded_techs = [
            str(t).strip()
            for t in (p.get("technologies") or [])
            if str(t).strip() and str(t).strip().lower() in raw_low
        ]
        desc = str(p.get("description") or "").strip()
        gh = str(p.get("github_url") or "").strip()
        lv = str(p.get("live_url") or "").strip()
        llm_projects.append({
            "name": pname[:160],
            "role": str(p.get("role") or "").strip()[:120],
            "description": desc[:400],
            "technologies": grounded_techs,
            "bullets": [desc] if desc else [],
            "github_url": gh if gh and gh.lower() in raw_low else "",
            "live_url": lv if lv and lv.lower() in raw_low else "",
            "metrics": [
                str(m).strip()
                for m in (p.get("metrics") or [])
                if str(m).strip() and str(m).strip().lower() in raw_low
            ],
        })

    if llm_projects:
        enriched["projects"] = _merge_projects(enriched.get("projects") or [], llm_projects)
        enriched["project_count"] = len(enriched["projects"])

    return enriched, True


def _run_coro(coro):
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)
    # If already inside an event loop, run in a worker thread
    import concurrent.futures
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as ex:
        return ex.submit(asyncio.run, coro).result()


_UNIVERSAL_EXTS = {".pdf", ".docx", ".doc", ".txt", ".rtf", ".png", ".jpg", ".jpeg", ".webp"}


def _detect_universal_kind(filename: str, content: bytes) -> str:
    """Validate file signature + extension across all supported universal resume formats."""
    ext = Path(filename or "").suffix.lower()
    if ext not in _UNIVERSAL_EXTS:
        return "unsupported"
    if ext in (".pdf", ".docx"):
        k = detect_kind(filename, content)
        return k if k in ("pdf", "docx") else "unsupported"
    # Reject Windows/ELF executables disguised as text/docs
    if content.startswith((b"MZ", b"\x7fELF")):
        return "unsupported"
    if ext == ".rtf":
        return "rtf" if content.lstrip().startswith(b"{\\rtf") else "unsupported"
    if ext == ".doc":
        return "doc" if content.startswith((b"\xd0\xcf\x11\xe0", b"{\\rtf")) or b"\x00" not in content[:512] else "unsupported"
    if ext == ".txt":
        is_utf16_bom = content.startswith((b"\xff\xfe", b"\xfe\xff"))
        return "txt" if (is_utf16_bom or b"\x00" not in content[:1024]) else "unsupported"
    if ext == ".png":
        return "png" if content.startswith(b"\x89PNG\r\n\x1a\n") else "unsupported"
    if ext in (".jpg", ".jpeg"):
        return "jpg" if content.startswith(b"\xff\xd8\xff") else "unsupported"
    if ext == ".webp":
        return "webp" if content.startswith(b"RIFF") and content[8:12] == b"WEBP" else "unsupported"
    return "unsupported"


MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB hard safety cap


def _max_concurrent_extractions() -> int:
    import os
    try:
        return max(1, min(8, int(os.getenv("MAX_CONCURRENT_EXTRACTIONS", "2"))))
    except ValueError:
        return 2


_LOOP_SEMAPHORES: "Dict[int, asyncio.Semaphore]" = {}


def _get_extraction_semaphore() -> asyncio.Semaphore:
    loop_id = id(asyncio.get_running_loop())
    sem = _LOOP_SEMAPHORES.get(loop_id)
    if sem is None:
        sem = asyncio.Semaphore(_max_concurrent_extractions())
        if len(_LOOP_SEMAPHORES) > 16:
            _LOOP_SEMAPHORES.clear()
        _LOOP_SEMAPHORES[loop_id] = sem
    return sem


async def extract_unified_resume_async(filename: str, content: bytes) -> Dict[str, Any]:
    """Run the shared layout-aware universal extraction pipeline asynchronously."""
    clean_name = (filename or "resume.pdf").strip()
    if not content:
        return {
            "extraction_status": "failed",
            "kind": "empty",
            "raw_text": "",
            "ocr_used": False,
            "page_provenance": [],
            "warnings": ["Uploaded file is empty."],
            "profile": {},
            "studio_data": {},
        }
    if len(content) > MAX_UPLOAD_BYTES:
        return {
            "extraction_status": "failed",
            "kind": "oversized",
            "raw_text": "",
            "ocr_used": False,
            "page_provenance": [],
            "warnings": [f"Uploaded file exceeds {MAX_UPLOAD_BYTES // (1024 * 1024)} MB safety limit."],
            "profile": {},
            "studio_data": {},
        }

    kind = _detect_universal_kind(clean_name, content)
    if kind == "unsupported":
        return {
            "extraction_status": "unsupported",
            "kind": kind,
            "raw_text": "",
            "ocr_used": False,
            "page_provenance": [],
            "warnings": [f"Unsupported or mismatched file type for '{clean_name}'."],
            "profile": {},
            "studio_data": {},
        }

    digest = hashlib.sha256(content).hexdigest()
    cache_key = f"unified_resume:{digest}"
    cached = ai_cache.get(cache_key)
    if isinstance(cached, dict):
        hit = copy.deepcopy(cached)
        hit["cache_hit"] = True
        return hit

    suffix = f".{kind}" if kind != "jpg" else ".jpg"
    tmp_path: Optional[Path] = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp.write(content)
            tmp_path = Path(tmp.name)

        ext_meta = DocumentExtractor.extract_document(str(tmp_path), filename=clean_name)
        raw_text = str(ext_meta.get("text") or "")
        warnings = list(ext_meta.get("warnings") or [])
        ocr_used = bool(ext_meta.get("ocr_used"))
        page_provenance: List[Dict[str, Any]] = list(ext_meta.get("page_provenance") or [])
        extraction_method = str(ext_meta.get("extraction_method") or ("ocr" if ocr_used else "native"))
        doc_confidence: Optional[float] = ext_meta.get("confidence")
        ext_status = str(ext_meta.get("status") or "")
        ext_partial = bool(ext_meta.get("partial"))
        ocr_status_override: Optional[str] = (
            ext_status if ext_status in ("ocr_unavailable", "ocr_failed", "partial") else None
        )

        # Page-level OCR fallback ONLY when DocumentExtractor did not already produce text/provenance
        if kind in ("png", "jpg", "webp") and not raw_text.strip() and not page_provenance:
            o_img = extract_image_bytes_with_ocr(content)
            warnings.extend(o_img["warnings"])
            page_provenance = o_img["page_provenance"]
            extraction_method = "ocr"
            if o_img["text"].strip():
                raw_text = o_img["text"]
                ocr_used = o_img["ocr_used"]
                doc_confidence = page_provenance[0].get("confidence") if page_provenance else None
            else:
                ocr_status_override = o_img["status"]
        elif kind == "pdf" and (not raw_text.strip() or (ext_meta.get("is_scanned") and not page_provenance)):
            o_pdf = extract_pdf_pages_with_ocr(content)
            warnings.extend(o_pdf["warnings"])
            page_provenance = o_pdf["page_provenance"]
            has_nat = any(p.get("method") == "native" and p.get("status") == "ok" for p in page_provenance)
            has_ocr = any(p.get("method") == "ocr" and p.get("status") == "ok" for p in page_provenance)
            extraction_method = "hybrid" if (has_nat and has_ocr) else ("ocr" if has_ocr else "native")
            c_vals = [float(p["confidence"]) for p in page_provenance if p.get("confidence") is not None]
            doc_confidence = round(sum(c_vals) / len(c_vals), 3) if c_vals else None
            if o_pdf["text"].strip():
                raw_text = o_pdf["text"]
                ocr_used = o_pdf["ocr_used"]
                if o_pdf["status"] == "partial":
                    ocr_status_override = "partial"
                    ext_partial = True
            else:
                ocr_status_override = o_pdf["status"]
                if settings.ai_configured:
                    try:
                        import base64
                        import fitz

                        vdoc = fitz.open(stream=content, filetype="pdf")
                        images: list[tuple[str, str]] = []
                        for pidx in range(min(2, vdoc.page_count)):
                            pix = vdoc[pidx].get_pixmap(dpi=150)
                            b64 = base64.b64encode(pix.tobytes("png")).decode("ascii")
                            images.append(("image/png", b64))
                        vdoc.close()
                        if images:
                            vres = get_provider().complete_vision(
                                "You are a precise OCR transcriber. Transcribe all readable text from the resume image(s) verbatim in reading order, preserving headings, contact info, skills, experience, projects, and education. Output plain text only.",
                                "Transcribe all text from this scanned resume.",
                                images,
                                temperature=0.0,
                                max_tokens=1500,
                                json_mode=False,
                            )
                            vtext = (vres.text or "").strip()
                            if vtext:
                                raw_text = vtext
                                ocr_used = True
                                extraction_method = "vision_ocr"
                                ocr_status_override = None
                    except Exception:
                        pass
        elif not raw_text.strip() and kind == "docx":
            s_ext = simple_extract(clean_name, content)
            warnings.extend(s_ext.warnings)
            if s_ext.text.strip():
                raw_text = s_ext.text

        if not raw_text.strip():
            empty_status = ocr_status_override or "failed"
            if kind == "pdf" and empty_status != "ocr_unavailable":
                if not any("no_text_layer" in w for w in warnings):
                    warnings.append("no_text_layer: PDF contains no extractable text.")
            return {
                "extraction_status": empty_status,
                "status": empty_status,
                "partial": False,
                "kind": kind,
                "raw_text": "",
                "pages": int(ext_meta.get("page_count") or 1),
                "ocr_used": ocr_used,
                "extraction_method": extraction_method,
                "confidence": doc_confidence,
                "page_provenance": page_provenance,
                "chunks_total": 0,
                "chunks_processed": 0,
                "unprocessed_chars": 0,
                "warnings": warnings or ["No readable text could be extracted."],
                "profile": {},
                "studio_data": {},
            }

        (resume_data, validation), simple_parsed = await asyncio.gather(
            parse_resume_document_pipeline(raw_text, ext_meta),
            asyncio.to_thread(simple_parse_resume, raw_text),
        )
        studio_dump = resume_data.model_dump()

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
        # Recover hyperlinks embedded in PDF annotations (e.g. clickable "LinkedIn | GitHub | Portfolio")
        for lnk in (ext_meta.get("links") or []):
            uri = str((lnk or {}).get("uri") or "").strip()
            ulow = uri.lower()
            if not uri.startswith(("http://", "https://")):
                continue
            if "linkedin.com" in ulow and not contact["linkedin"]:
                contact["linkedin"] = uri
            elif "github.com" in ulow and not contact["github"]:
                contact["github"] = uri
            elif "linkedin.com" not in ulow and "github.com" not in ulow and not contact["website"]:
                contact["website"] = uri

        # Fuzzy recovery for OCR'd/mangled social URLs (scanned & image resumes)
        if not contact["linkedin"] or not contact["github"]:
            from app.services.resume.extract import recover_ocr_social_links

            ocr_links = recover_ocr_social_links(raw_text)
            if not contact["linkedin"] and ocr_links.get("linkedin"):
                contact["linkedin"] = ocr_links["linkedin"]
            if not contact["github"] and ocr_links.get("github"):
                contact["github"] = ocr_links["github"]
        if not contact["website"]:
            from app.services.resume.extract import URL_RE as _URL_RE

            _cand_urls = [
                u for u in _URL_RE.findall(raw_text)
                if "linkedin.com" not in u.lower() and "github.com" not in u.lower()
            ]
            if _cand_urls:
                contact["website"] = _cand_urls[0]

        experience = []
        for exp in (studio_dump.get("experience") or []):
            experience.append({
                "title": exp.get("position") or "",
                "company": exp.get("company") or "",
                "location": exp.get("location") or "",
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

        studio_certs = [c.get("name") or "" for c in (studio_dump.get("certifications") or []) if c.get("name")]
        simple_certs = list(simple_parsed.get("certifications") or [])
        certifications = simple_certs if len(simple_certs) > len(studio_certs) else (studio_certs or simple_certs)

        val_warnings = list(validation.get("warnings") or [])
        all_warnings = warnings + [str(w.get("message") if isinstance(w, dict) else w) for w in val_warnings]
        status = "partial" if (ext_meta.get("is_scanned") and not ocr_used) or len(all_warnings) > 4 else "complete"

        raw_name = str(pinfo.get("fullName") or simple_parsed.get("name") or "").strip()
        name_hint = str(ext_meta.get("header_name_hint") or "").strip()
        loc_norm = re.sub(r"[^a-z0-9]+", " ", (contact.get("location") or "").lower()).strip()
        name_norm = re.sub(r"[^a-z0-9]+", " ", raw_name.lower()).strip()
        looks_like_location = bool(
            (loc_norm and name_norm and name_norm == loc_norm)
            or re.match(r"^[A-Z][a-zA-Z.\s-]+\s+(?:CA|NY|TX|WA|MA|IL|FL|GA|NJ|PA|CO|OH|NC|VA|UK|USA)$", raw_name)
        )
        if name_hint and (
            not raw_name
            or "," in raw_name
            or looks_like_location
            or raw_name.startswith(("•", "-", "*"))
            or len(raw_name.split()) > 5
        ):
            raw_name = name_hint

        raw_headline = str(pinfo.get("professionalTitle") or pinfo.get("headline") or simple_parsed.get("headline") or "").strip()
        if raw_headline and raw_name and raw_headline.lower() == raw_name.lower():
            alt_hl = str(simple_parsed.get("headline") or "").strip()
            raw_headline = alt_hl if (alt_hl and alt_hl.lower() != raw_name.lower()) else ""

        profile = {
            "name": raw_name,
            "headline": raw_headline,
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
            "languages": studio_dump.get("languages") or [],
            "publications": studio_dump.get("publications") or [],
            "volunteer_experience": studio_dump.get("volunteerExperience") or [],
            "leadership": [
                cs for cs in (studio_dump.get("customSections") or [])
                if str(cs.get("normalizedCategory") or "") == "leadership"
            ],
            "references": [
                cs for cs in (studio_dump.get("customSections") or [])
                if str(cs.get("normalizedCategory") or "") == "references"
            ],
            "custom_sections": [
                cs for cs in (studio_dump.get("customSections") or [])
                if str(cs.get("normalizedCategory") or "") not in ("leadership", "references")
            ],
            "extraction_status": status,
            "layout_type": ext_meta.get("layout") or "single_column",
            "page_count": int(ext_meta.get("page_count") or 1),
            "field_evidence": studio_dump.get("fieldEvidence") or [],
            "confidence": validation.get("confidence", 0.85),
            "detected_sections": (studio_dump.get("extractionReport") or {}).get("detectedSections") or simple_parsed.get("detected_sections") or [],
            "missing_sections": simple_parsed.get("missing_sections") or [],
            "warnings": all_warnings[:15],
        }

        profile, llm_enriched = await asyncio.to_thread(_enrich_profile_with_llm, profile, raw_text)
        profile["llm_enriched"] = llm_enriched

        # Optional selective Gemma Vision pass (opt-in via ENABLE_GEMMA_VISION=true; 0 calls on clean native resumes)
        from app.services.resume.vision_extractor import enhance_with_gemma_vision

        profile, vision_metrics = await asyncio.to_thread(
            enhance_with_gemma_vision, content, kind, profile, raw_text, page_provenance
        )
        if vision_metrics.get("warnings"):
            all_warnings.extend(vision_metrics["warnings"])

        profile["schema_version"] = SCHEMA_VERSION
        profile["engine_version"] = ENGINE_VERSION
        profile["field_provenance"] = build_field_provenance(
            profile,
            raw_text,
            extraction_method=extraction_method,
            doc_confidence=doc_confidence,
        )

        # Build integrated Document IR, typed Knowledge Graph, and Quality Report
        from app.services.resume.document_ir import build_document_ir
        from app.services.resume.extraction_quality import evaluate_extraction_quality
        from app.services.resume.knowledge_graph import build_resume_knowledge_graph

        doc_ir = build_document_ir(
            filename=clean_name,
            file_kind=kind,
            raw_text=raw_text,
            ext_meta=ext_meta,
            page_provenance=page_provenance,
        ).model_dump()
        knowledge_graph = build_resume_knowledge_graph(profile).model_dump()
        quality_report = evaluate_extraction_quality(
            profile, raw_text, graph_contradictions=knowledge_graph.get("contradictions")
        )
        profile["quality_status"] = quality_report["quality_status"]

        validated_profile = CanonicalResumeProfile.model_validate(profile).model_dump()

        chunk_cov = _chunk_coverage(raw_text)
        if chunk_cov["unprocessed_chars"] > 0:
            all_warnings.append(
                f"Document exceeds chunk window ({chunk_cov['unprocessed_chars']} trailing chars not LLM-enriched)."
            )
            status = "partial"

        final_status = ocr_status_override or status
        is_partial = bool(ext_partial or final_status == "partial" or chunk_cov["unprocessed_chars"] > 0)
        if is_partial and final_status == "complete":
            final_status = "partial"

        out_payload = {
            "schema_version": SCHEMA_VERSION,
            "engine_version": ENGINE_VERSION,
            "extraction_status": final_status,
            "status": final_status,
            "partial": is_partial,
            "kind": kind,
            "raw_text": raw_text,
            "pages": int(ext_meta.get("page_count") or 1),
            "ocr_used": ocr_used,
            "extraction_method": extraction_method,
            "confidence": doc_confidence if doc_confidence is not None else validation.get("confidence", 0.85),
            "page_provenance": page_provenance,
            "llm_enriched": llm_enriched,
            "vision_metrics": vision_metrics,
            "document_ir": doc_ir,
            "knowledge_graph": knowledge_graph,
            "quality_report": quality_report,
            "chunk_coverage": chunk_cov,
            "chunks_total": chunk_cov["chunks_total"],
            "chunks_processed": chunk_cov["chunks_processed"],
            "unprocessed_chars": chunk_cov["unprocessed_chars"],
            "warnings": all_warnings[:15],
            "profile": validated_profile,
            "studio_data": studio_dump,
            "validation": validation,
            "cache_hit": False,
        }
        ai_cache.set(cache_key, copy.deepcopy(out_payload), ttl_seconds=1800.0)
        return out_payload
    finally:
        if tmp_path is not None:
            try:
                tmp_path.unlink(missing_ok=True)
            except OSError:
                pass


def extract_unified_resume(filename: str, content: bytes) -> Dict[str, Any]:
    """Synchronous wrapper around ``extract_unified_resume_async``."""
    return _run_coro(extract_unified_resume_async(filename, content))
