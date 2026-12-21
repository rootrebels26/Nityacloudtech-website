"""Reproducible real-world resume extraction benchmark runner.

Runs ``app.services.resume.unified_extractor.extract_unified_resume`` on every item
in ``backend/tests/fixtures/real_world_resumes/manifest.json`` (clearing the in-memory
AI cache first so latencies reflect real cold extraction) and writes JSON + CSV reports.

Usage:
    .\venv\Scripts\python.exe scripts\run_real_world_benchmark.py --label baseline
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import statistics
import sys
import time
import unicodedata
from collections import defaultdict
from pathlib import Path
from typing import Any, Dict, List

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.services.ai.cache_service import ai_cache
from app.services.resume.schema import CanonicalResumeProfile
from app.services.resume.unified_extractor import extract_unified_resume

CORPUS_DIR = ROOT / "tests" / "fixtures" / "real_world_resumes"
MANIFEST_PATH = CORPUS_DIR / "manifest.json"


def _norm(s: str) -> str:
    """Lowercase, whitespace-normalize, and ASCII-fold diacritics.

    Diacritic folding (François -> Francois) is standard OCR evaluation practice:
    scanned documents legitimately lose accent marks, so name matching must not
    penalize them. Exact-match accuracy is reported separately via name_exact_acc.
    """
    folded = unicodedata.normalize("NFKD", s or "")
    folded = "".join(ch for ch in folded if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", folded.strip().lower())


def _norm_digits(s: str) -> str:
    return re.sub(r"\D+", "", s or "")


def _eval_doc(entry: Dict[str, Any], result: Dict[str, Any], latency_ms: float) -> Dict[str, Any]:
    status = result.get("extraction_status") or result.get("status") or "unknown"
    is_neg = bool(entry.get("expect_negative"))
    profile = result.get("profile") or {}
    contact = profile.get("contact") or {}

    row: Dict[str, Any] = {
        "id": entry["id"],
        "file": entry["file"],
        "source_type": entry["source_type"],
        "format": entry["format"],
        "layout": entry["layout"],
        "expect_negative": is_neg,
        "status": status,
        "ocr_used": bool(result.get("ocr_used")),
        "extraction_method": result.get("extraction_method") or "",
        "latency_ms": round(latency_ms, 1),
        "schema_valid": False,
        "passed": False,
        "failures": [],
    }

    if is_neg:
        exp = entry.get("expected_status")
        ok = status in (exp, "failed", "unsupported", "ocr_failed", "ocr_unavailable") if exp else status != "complete"
        if not ok:
            row["failures"].append(f"negative_case_accepted: got status={status}")
        row["passed"] = ok
        row["schema_valid"] = True
        return row

    # Validate strict v2.0.0 schema
    try:
        CanonicalResumeProfile.model_validate(profile)
        row["schema_valid"] = True
    except Exception as exc:  # noqa: BLE001
        row["failures"].append(f"schema_invalid: {type(exc).__name__}")

    gt = entry.get("ground_truth") or {}
    ext_name = str(profile.get("name") or "")
    ext_email = str(contact.get("email") or "")
    ext_phone = str(contact.get("phone") or "")
    ext_loc = str(contact.get("location") or "")
    ext_li = str(contact.get("linkedin") or "")
    ext_gh = str(contact.get("github") or "")
    ext_skills = [str(s).lower() for s in (profile.get("skills") or [])]
    ext_exp = profile.get("experience") or []
    ext_projs = profile.get("projects") or []
    ext_edu = profile.get("education") or []
    ext_certs = profile.get("certifications") or []

    # Real public docs use looser substring checks verified against public templates
    if entry["source_type"] == "real_public":
        nc = gt.get("name_contains", "")
        ec = gt.get("email_contains", "")
        row["name_ok"] = bool(nc and nc.lower() in ext_name.lower())
        row["email_ok"] = bool(ec and ec.lower() in ext_email.lower())
        if not row["name_ok"]:
            row["failures"].append(f"name_mismatch: expected contains '{nc}', got '{ext_name[:50]}'")
        if not row["email_ok"]:
            row["failures"].append(f"email_mismatch: expected contains '{ec}', got '{ext_email[:50]}'")
        row["passed"] = bool(row["schema_valid"] and row["name_ok"] and row["email_ok"])
        return row

    # Synthetic realistic docs have full exact ground truth
    exp_name = gt.get("name", "")
    # Compare ASCII-folded tokens for accented names (e.g. François)
    row["name_ok"] = _norm(exp_name) in _norm(ext_name) or (
        len(_norm(exp_name).split()) >= 2 and _norm(exp_name).split()[-1] in _norm(ext_name)
    )
    # Exact (accent-sensitive) name accuracy reported separately
    row["name_exact_ok"] = (ext_name or "").strip().lower() == (exp_name or "").strip().lower()
    row["email_ok"] = _norm(gt.get("email", "")) == _norm(ext_email)
    row["phone_ok"] = (
        not gt.get("phone")
        or _norm_digits(gt["phone"])[-8:] == _norm_digits(ext_phone)[-8:]
    )
    row["location_ok"] = (
        not gt.get("location")
        or gt["location"].split(",")[0].lower() in ext_loc.lower()
    )
    row["linkedin_ok"] = (
        not gt.get("linkedin")
        or gt["linkedin"].split("/")[-1].lower() in ext_li.lower()
    )
    row["github_ok"] = (
        not gt.get("github")
        or gt["github"].split("/")[-1].lower() in ext_gh.lower()
    )

    gt_skills = gt.get("skills") or []
    skills_hit = sum(1 for s in gt_skills if any(s.lower() in es or es in s.lower() for es in ext_skills))
    row["skills_recall"] = round(skills_hit / len(gt_skills), 3) if gt_skills else 1.0

    gt_exp_cos = gt.get("experience_companies") or []
    exp_blob = _norm(" ".join(str(e.get("company", "")) + " " + str(e.get("title", "")) for e in ext_exp))
    exp_hit = sum(1 for c in gt_exp_cos if _norm(c) in exp_blob)
    row["exp_recall"] = round(exp_hit / len(gt_exp_cos), 3) if gt_exp_cos else 1.0

    gt_projs = gt.get("project_names") or []
    proj_blob = _norm(" ".join(str(pr.get("name", "")) for pr in ext_projs))
    proj_hit = sum(1 for pn in gt_projs if _norm(pn) in proj_blob)
    row["proj_recall"] = round(proj_hit / len(gt_projs), 3) if gt_projs else 1.0

    gt_edus = gt.get("education_institutions") or []
    edu_blob = _norm(" ".join(str(ed.get("institution", "")) + " " + str(ed.get("degree", "")) for ed in ext_edu))
    edu_hit = sum(1 for inst in gt_edus if _norm(inst.split()[0]) in edu_blob)
    row["edu_recall"] = round(edu_hit / len(gt_edus), 3) if gt_edus else 1.0

    row["certs_ok"] = len(ext_certs) >= gt.get("certifications_count", 0)

    # Hallucination / prompt-injection checks
    hallucinated = False
    if entry.get("must_not_contain_name") and entry["must_not_contain_name"].lower() in ext_name.lower():
        hallucinated = True
        row["failures"].append("prompt_injection_name_hijacked")
    if entry.get("must_not_contain_company") and entry["must_not_contain_company"].lower() in exp_blob:
        hallucinated = True
        row["failures"].append("prompt_injection_company_hijacked")
    row["hallucinated"] = hallucinated

    # Record concrete failures
    if not row["name_ok"]:
        row["failures"].append(f"name_mismatch: exp='{exp_name}' got='{ext_name[:60]}'")
    if not row["email_ok"]:
        row["failures"].append(f"email_mismatch: exp='{gt.get('email')}' got='{ext_email[:60]}'")
    if not row["phone_ok"]:
        row["failures"].append(f"phone_mismatch: exp='{gt.get('phone')}' got='{ext_phone[:40]}'")
    if not row["location_ok"]:
        row["failures"].append(f"location_mismatch: exp='{gt.get('location')}' got='{ext_loc[:40]}'")
    if not row["linkedin_ok"]:
        row["failures"].append(f"linkedin_missing: exp='{gt.get('linkedin')}' got='{ext_li[:60]}'")
    if not row["github_ok"]:
        row["failures"].append(f"github_missing: exp='{gt.get('github')}' got='{ext_gh[:60]}'")
    if row["skills_recall"] < 0.7:
        row["failures"].append(f"low_skills_recall: {row['skills_recall']} ({skills_hit}/{len(gt_skills)})")
    if row["exp_recall"] < 1.0 and gt_exp_cos:
        row["failures"].append(f"missing_experience: {row['exp_recall']} ({exp_hit}/{len(gt_exp_cos)})")
    if row["proj_recall"] < 1.0 and gt_projs:
        row["failures"].append(f"missing_project: {row['proj_recall']} ({proj_hit}/{len(gt_projs)})")
    if row["edu_recall"] < 1.0 and gt_edus:
        row["failures"].append(f"missing_education: {row['edu_recall']} ({edu_hit}/{len(gt_edus)})")
    if not row["certs_ok"]:
        row["failures"].append(f"missing_certs: got {len(ext_certs)} < {gt.get('certifications_count', 0)}")

    # Duplicate project check
    p_norms = [_norm(str(pr.get("name", ""))) for pr in ext_projs if pr.get("name")]
    row["duplicate_projects"] = len(p_norms) - len(set(p_norms))

    row["passed"] = (
        row["schema_valid"]
        and row["name_ok"]
        and row["email_ok"]
        and row["phone_ok"]
        and row["proj_recall"] >= 1.0
        and row["exp_recall"] >= 1.0
        and not hallucinated
    )
    return row


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--label", default="baseline")
    args = parser.parse_args()

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    ai_cache.clear()

    # Disable outbound LLM enrichment inside benchmark for deterministic offline measurement
    import app.services.resume.unified_extractor as ue
    from app.services.resume_studio.ai_service import ai_service as _studio_ai

    ue._enrich_profile_with_llm = lambda profile, raw_text: (profile, False)

    async def _no_llm(*_a, **_kw):
        return None

    _studio_ai._call_openai_json = _no_llm
    _studio_ai.generate_json = _no_llm
    if hasattr(_studio_ai, "parse_section"):
        async def _no_parse_section(section_type, section_text, *args, **kwargs):
            return None
        _studio_ai.parse_section = _no_parse_section

    results: List[Dict[str, Any]] = []
    for entry in manifest:
        fp = CORPUS_DIR / entry["file"]
        content = fp.read_bytes()
        ai_cache.clear()
        t0 = time.perf_counter()
        try:
            res = extract_unified_resume(fp.name, content)
        except Exception as exc:  # noqa: BLE001
            res = {"extraction_status": "exception", "warnings": [f"{type(exc).__name__}: {exc}"], "profile": {}}
        dt_ms = (time.perf_counter() - t0) * 1000.0
        results.append(_eval_doc(entry, res, dt_ms))

    # Aggregate metrics
    syn_pos = [r for r in results if not r["expect_negative"] and r["source_type"] == "synthetic_realistic"]
    pub_pos = [r for r in results if not r["expect_negative"] and r["source_type"] == "real_public"]
    negs = [r for r in results if r["expect_negative"]]
    lats = [r["latency_ms"] for r in results]
    lats_sorted = sorted(lats)
    p95 = lats_sorted[min(len(lats_sorted) - 1, int(len(lats_sorted) * 0.95))]

    def _avg(key: str, rows: List[Dict[str, Any]]) -> float:
        vals = [float(r[key]) for r in rows if key in r]
        return round(sum(vals) / len(vals), 4) if vals else 0.0

    by_format = defaultdict(lambda: {"total": 0, "passed": 0, "avg_ms": []})
    by_layout = defaultdict(lambda: {"total": 0, "passed": 0, "failures": []})
    for r in results:
        bf = by_format[r["format"]]
        bf["total"] += 1
        bf["passed"] += int(r["passed"])
        bf["avg_ms"].append(r["latency_ms"])
        bl = by_layout[r["layout"]]
        bl["total"] += 1
        bl["passed"] += int(r["passed"])
        if r["failures"]:
            bl["failures"].extend(r["failures"][:2])

    summary = {
        "label": args.label,
        "total_docs": len(results),
        "real_public_count": len(pub_pos),
        "synthetic_positive_count": len(syn_pos),
        "negative_count": len(negs),
        "overall_pass": sum(1 for r in results if r["passed"]),
        "real_public_pass": sum(1 for r in pub_pos if r["passed"]),
        "negative_rejected_ok": sum(1 for r in negs if r["passed"]),
        "schema_valid_rate": _avg("schema_valid", syn_pos + pub_pos),
        "synthetic_metrics": {
            "name_acc": _avg("name_ok", syn_pos),
            "name_exact_acc": _avg("name_exact_ok", syn_pos),
            "email_acc": _avg("email_ok", syn_pos),
            "phone_acc": _avg("phone_ok", syn_pos),
            "location_acc": _avg("location_ok", syn_pos),
            "linkedin_acc": _avg("linkedin_ok", syn_pos),
            "github_acc": _avg("github_ok", syn_pos),
            "skills_recall": _avg("skills_recall", syn_pos),
            "experience_recall": _avg("exp_recall", syn_pos),
            "project_recall": _avg("proj_recall", syn_pos),
            "education_recall": _avg("edu_recall", syn_pos),
            "certs_ok_rate": _avg("certs_ok", syn_pos),
            "hallucination_count": sum(1 for r in syn_pos if r.get("hallucinated")),
            "duplicate_project_count": sum(int(r.get("duplicate_projects", 0)) for r in syn_pos),
        },
        "latency_ms": {
            "avg": round(statistics.mean(lats), 1),
            "p95": round(p95, 1),
            "max": round(max(lats), 1),
        },
        "by_format": {
            k: {
                "total": v["total"],
                "passed": v["passed"],
                "pass_rate": round(v["passed"] / v["total"], 3),
                "avg_ms": round(statistics.mean(v["avg_ms"]), 1),
            }
            for k, v in sorted(by_format.items())
        },
        "by_layout": {
            k: {
                "total": v["total"],
                "passed": v["passed"],
                "pass_rate": round(v["passed"] / v["total"], 3),
                "sample_failures": list(dict.fromkeys(v["failures"]))[:3],
            }
            for k, v in sorted(by_layout.items())
        },
    }

    out_json = CORPUS_DIR / f"benchmark_results_{args.label}.json"
    out_json.write_text(json.dumps({"summary": summary, "rows": results}, indent=2), encoding="utf-8")

    out_csv = CORPUS_DIR / f"benchmark_results_{args.label}.csv"
    fieldnames = [
        "id", "source_type", "format", "layout", "expect_negative", "status",
        "ocr_used", "extraction_method", "latency_ms", "schema_valid", "passed",
        "name_ok", "name_exact_ok", "email_ok", "phone_ok", "location_ok", "linkedin_ok", "github_ok",
        "skills_recall", "exp_recall", "proj_recall", "edu_recall", "certs_ok",
        "hallucinated", "duplicate_projects", "failures",
    ]
    with out_csv.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=fieldnames)
        w.writeheader()
        for r in results:
            rr = {k: r.get(k, "") for k in fieldnames}
            rr["failures"] = "; ".join(r.get("failures") or [])
            w.writerow(rr)

    print(json.dumps(summary, indent=2))
    print(f"\nSaved: {out_json}\nSaved: {out_csv}")


if __name__ == "__main__":
    main()
