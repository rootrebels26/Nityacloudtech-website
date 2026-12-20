"""104-resume synthetic benchmark for the shared unified resume extraction engine.

Tests schema v2.0.0 validation, field provenance, contact/email/phone accuracy,
multi-project recall across diverse layouts & headings, deep project attributes,
multi-page extraction, zero hallucination on missing fields, and negative file checks.
"""
from __future__ import annotations

import re
import time
from typing import Dict, List, Tuple

import fitz
import pytest

from app.services.resume.schema import ENGINE_VERSION, SCHEMA_VERSION, CanonicalResumeProfile
from app.services.resume.unified_extractor import _chunk_resume_text, extract_unified_resume

_HEADING_SETS = [
    ("SUMMARY", "TECHNICAL SKILLS", "EXPERIENCE", "PROJECTS", "EDUCATION", "CERTIFICATIONS"),
    ("PROFESSIONAL SUMMARY", "TECHNICAL & CORE SKILLS", "PROFESSIONAL EXPERIENCE", "KEY PROJECTS & SYSTEMS", "EDUCATION", "CERTIFICATES"),
    ("PROFILE", "CORE COMPETENCIES", "WORK HISTORY", "SELECTED PROJECTS", "ACADEMICS", "LICENSES & CERTIFICATIONS"),
    ("ABOUT ME", "SKILLS", "EMPLOYMENT HISTORY", "TECHNICAL PROJECTS", "EDUCATION", "CERTIFICATIONS"),
]

_ROLES = [
    ("Python Backend Engineer", "FastAPI, PostgreSQL, Redis, Docker, JWT", "Distributed Rate Limiter", "Built sliding-window JWT authentication API with Redis caching that reduced latency by 35%."),
    ("AI Engineer", "Python, PyTorch, LangChain, FAISS, AWS", "RAG Support Copilot", "Implemented document chunking, embedding pipeline, and RAG evaluation on 12k support tickets."),
    ("Full Stack Developer", "React, TypeScript, Node.js, MySQL, Docker", "Booking Workflow Portal", "Designed REST APIs with RBAC authorization and resolved booking deadlock challenge under peak traffic."),
    ("Data Engineer", "Python, PySpark, SQL, Azure, Microsoft Fabric", "Enterprise Lakehouse ETL", "Built medallion ETL ingestion pipeline processing 4M daily events with automated data cleaning."),
    ("ML Engineer", "Python, Scikit-learn, XGBoost, Pandas, Render", "Fraud Detection Engine", "Trained XGBoost model on imbalanced transaction dataset and solved drift bottleneck using retraining."),
]

_NAMES = [
    "Aarav Sharma", "Priya Nair", "Rohan Kapoor", "Ananya Das", "Vikram Rao",
    "Sneha Reddy", "Kabir Mehta", "Neha Kulkarni", "Arjun Verma", "Meera Iyer",
    "Siddharth Bose", "Divya Menon", "Karan Joshi",
]


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def _build_pdf_bytes(text: str, *, multipage: bool = False) -> bytes:
    doc = fitz.open()
    if multipage:
        parts = text.split("\n\n===PAGE===\n\n")
        for chunk in parts:
            doc.new_page().insert_text((36, 40), chunk, fontsize=8.5)
    else:
        doc.new_page().insert_text((36, 40), text.replace("\n\n===PAGE===\n\n", "\n\n"), fontsize=8.5)
    return doc.tobytes()


def _generate_100_cases() -> List[Tuple[str, bytes, Dict]]:
    cases: List[Tuple[str, bytes, Dict]] = []
    idx = 0
    for r_i, (role, stack, proj_base, proj_bullet) in enumerate(_ROLES):
        for n_i, name in enumerate(_NAMES):
            # 5 roles * 13 names = 65 base, then +35 variations = 100 valid resumes
            if len(cases) >= 100:
                break
            hs = _HEADING_SETS[(r_i + n_i) % len(_HEADING_SETS)]
            email = f"{name.lower().replace(' ', '.')}.{idx}@example.org"
            omit_phone = (idx % 7 == 0)
            omit_cgpa = (idx % 5 == 0)
            phone = "" if omit_phone else f"+91 98{idx:02d}1234{(idx + 10) % 99:02d}"
            is_multi = (idx % 3 == 0)
            empty_stack_label = (idx % 2 == 0)

            p1_name = f"{proj_base} {idx}"
            p2_name = f"Analytics Pipeline {idx}"
            stack_line_1 = "Tech Stack:" if empty_stack_label else f"Stack: {stack}"
            stack_line_2 = "Tech Stack:" if empty_stack_label else "Stack: Python, SQL, Docker"
            cgpa_line = "Coursework: DBMS, Algorithms." if omit_cgpa else "CGPA: 8.4/10 | Coursework: DBMS, Algorithms."

            page1 = (
                f"{name}\n"
                f"{role}\n"
                f"{email}" + (f" | {phone}" if phone else "") + " | Bengaluru, India\n\n"
                f"{hs[0]}\n"
                f"Results-focused {role} experienced in building reliable production systems.\n\n"
                f"{hs[1]}\n"
                f"Core: {stack}\n\n"
                f"{hs[2]}\n"
                f"{role} — Acme Systems   Jan 2023 - Present | Bengaluru, India\n"
                f"- Delivered scalable services using {stack}.\n"
            )
            page2 = (
                f"{hs[3]}\n"
                f"{p1_name}\n"
                f"{stack_line_1}\n"
                f"- {proj_bullet}\n"
                f"{p2_name}\n"
                f"{stack_line_2}\n"
                f"- Built automated reporting pipeline with pytest unit tests.\n\n"
                f"{hs[4]}\n"
                f"Example Institute of Technology | B.Tech Computer Science 2019 - 2023\n"
                f"{cgpa_line}\n\n"
                f"{hs[5]}\n"
                f"Cloud Foundations Cert • SQL Mastery Cert\n"
            )
            full_text = f"{page1}\n\n===PAGE===\n\n{page2}"
            ext = ".txt" if (idx % 10 == 9) else ".pdf"
            fn = f"synth_{idx:03d}{ext}"
            raw = full_text.replace("\n\n===PAGE===\n\n", "\n\n").encode("utf-8") if ext == ".txt" else _build_pdf_bytes(full_text, multipage=is_multi)
            cases.append((fn, raw, {
                "name": name,
                "email": email,
                "phone_digits": re.sub(r"\D", "", phone),
                "omit_phone": omit_phone,
                "omit_cgpa": omit_cgpa,
                "expected_projects": [p1_name, p2_name],
            }))
            idx += 1

    # Top up from 65 -> 100 with extra multi-page & unusual-heading variants
    extra = 0
    while len(cases) < 100:
        role, stack, proj_base, proj_bullet = _ROLES[extra % len(_ROLES)]
        name = _NAMES[extra % len(_NAMES)]
        hs = _HEADING_SETS[extra % len(_HEADING_SETS)]
        email = f"extra.{extra}.{name.lower().replace(' ', '.')}@example.org"
        p1 = f"Cloud Monitor {extra}"
        p2 = f"Query Optimizer {extra}"
        p3 = f"Feature Store {extra}"
        txt = (
            f"{name}\n{role}\n{email} | +91 9123456{extra:03d}\n\n"
            f"{hs[1]}\n{stack}\n\n"
            f"{hs[2]}\nSenior {role} at Northstar Labs   Mar2022 - March-2026 | Pune, India\n- Led platform delivery.\n\n"
            f"===PAGE===\n\n"
            f"{hs[3]}\n"
            f"{p1}\nTech Stack:\n- {proj_bullet}\n"
            f"{p2}\nStack: Python, SQL, PostgreSQL\n- Reduced query latency by 40%.\n"
            f"{p3}\nStack: Python, Redis, Docker\n- Implemented feature engineering and JWT auth.\n\n"
            f"{hs[4]}\nNational Institute of Tech | B.E. CSE 2018 - 2022\n"
        )
        cases.append((f"synth_extra_{extra:03d}.pdf", _build_pdf_bytes(txt, multipage=True), {
            "name": name,
            "email": email,
            "phone_digits": f"919123456{extra:03d}",
            "omit_phone": False,
            "omit_cgpa": True,
            "expected_projects": [p1, p2, p3],
        }))
        extra += 1

    return cases


def test_chunk_resume_text_preserves_late_sections():
    long_text = ("Experience detail. " * 260) + "LATE_PROJECT_MARKER: Quantum Cache Engine"
    chunks = _chunk_resume_text(long_text, chunk_size=4500, overlap=300, max_chunks=3)
    assert len(chunks) >= 2
    assert any("LATE_PROJECT_MARKER" in c for c in chunks)


def test_100_synthetic_resumes_benchmark():
    cases = _generate_100_cases()
    assert len(cases) == 100

    email_ok = 0
    phone_ok = 0
    phone_total = 0
    proj_expected = 0
    proj_found = 0
    hallucinated_phone = 0
    hallucinated_cgpa = 0
    schema_ok = 0
    total_ms = 0.0

    for fn, raw, gt in cases:
        t0 = time.perf_counter()
        res = extract_unified_resume(fn, raw)
        total_ms += (time.perf_counter() - t0) * 1000.0

        prof = res.get("profile") or {}
        validated = CanonicalResumeProfile.model_validate(prof)
        assert validated.schema_version == SCHEMA_VERSION
        assert validated.engine_version == ENGINE_VERSION
        assert "email" in validated.field_provenance
        assert "projects" in validated.field_provenance
        schema_ok += 1

        contact = prof.get("contact") or {}
        if gt["email"].lower() in (contact.get("email") or "").lower():
            email_ok += 1

        got_digits = re.sub(r"\D", "", contact.get("phone") or "")
        if gt["omit_phone"]:
            if got_digits:
                hallucinated_phone += 1
        else:
            phone_total += 1
            if gt["phone_digits"][-10:] in got_digits:
                phone_ok += 1

        if gt["omit_cgpa"]:
            for edu in prof.get("education") or []:
                if (edu.get("gpa") or "").strip():
                    hallucinated_cgpa += 1

        got_proj_norms = [_norm(p.get("name", "")) for p in (prof.get("projects") or [])]
        for exp_p in gt["expected_projects"]:
            proj_expected += 1
            en = _norm(exp_p)
            if any(en in gp or gp in en for gp in got_proj_norms if gp):
                proj_found += 1

    email_acc = email_ok / len(cases)
    phone_acc = phone_ok / max(1, phone_total)
    proj_recall = proj_found / max(1, proj_expected)
    avg_ms = total_ms / len(cases)

    print(
        f"\n[100-RESUME BENCHMARK] schema_ok={schema_ok}/100 | "
        f"email_acc={email_acc:.3f} | phone_acc={phone_acc:.3f} | "
        f"project_recall={proj_recall:.3f} ({proj_found}/{proj_expected}) | "
        f"hallucinated_phone={hallucinated_phone} | hallucinated_cgpa={hallucinated_cgpa} | "
        f"avg_ms={avg_ms:.1f}ms"
    )

    assert schema_ok == 100
    assert email_acc >= 0.98
    assert phone_acc >= 0.95
    assert proj_recall >= 0.95
    assert hallucinated_phone == 0
    assert hallucinated_cgpa == 0


def test_negative_and_unsupported_files():
    empty_res = extract_unified_resume("empty.pdf", b"")
    assert empty_res["extraction_status"] == "failed"

    bad_ext = extract_unified_resume("malware.exe", b"MZ\x90\x00not a resume")
    assert bad_ext["extraction_status"] == "unsupported"

    mismatch = extract_unified_resume("fake.pdf", b"MZ\x90\x00not really pdf")
    assert mismatch["extraction_status"] == "unsupported"

    corrupt_pdf = extract_unified_resume("corrupt.pdf", b"%PDF-1.4\ncorrupted bytes")
    assert corrupt_pdf["extraction_status"] in ("failed", "unsupported")
