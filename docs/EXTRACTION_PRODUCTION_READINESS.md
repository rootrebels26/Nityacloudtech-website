# Extraction Production Readiness

**Date:** 2026-12-21 · Verdict: **PRODUCTION-READY for the current scope**, with documented gaps and benchmark-gated next steps.

## Readiness checklist

| Criterion | Status | Evidence |
|---|---|---|
| Accurate extraction from diverse layouts | ✅ | 106–108/108 corpus pass (see benchmark doc); single/two/three-column, sidebar, header/footer, academic, ambiguous headings |
| Multi-column documents | ✅ | Gutter-based dynamic cut (any ratio), sidebar-first reading, overlap assignment for wide blocks |
| Native + scanned PDF | ✅ | PyMuPDF native path; Tesseract OCR path with OSD rotation, timeouts, budgets; mixed-page routing |
| DOCX extraction | ✅ | python-docx XML walk: paragraphs, tables, headers/footers, hyperlinks, text boxes |
| Section classification | ✅ | Unified synonym map + confidence classifier + custom-section fallback; heading-only sections preserved |
| Entity relationships | ✅ | Knowledge graph: extracted vs inferred edges, employer/position/skill/education/certification nodes, contradiction detection |
| No invented personal information | ✅ | Grounding checks, `missing` status for absent fields, 0 hallucinations in benchmark |
| Low duplicate extraction | ✅ | `_merge_projects` dedupe, 0 duplicates in benchmark |
| Evidence-backed fields | ✅ | field_provenance (value/original_value/source_page/bbox/method/confidence/status), source_blocks, page_provenance |
| Confidence & uncertainty | ✅ | Calibrated confidence (OCR penalty), `requiresReview` flags, `uncertain` status |
| Complete canonical schema mapping | ✅ | CanonicalResumeProfile v2.0.0 + ResumeData v1.1.0; all 16 section types + custom sections |
| Resume Builder integration | ✅ | Same engine; import/studio endpoints verified; export unaffected |
| Interview Coach integration | ✅ | Same engine; evidence-grounded prompts; two-layer report |
| No existing feature regression | ✅ | 86/86 backend tests pass (extraction + studio + interview suites) |
| Measured latency & memory | ✅ | Benchmark avg/P95/max; load-test script; concurrency semaphore; memory guards |
| Security & privacy | ✅ | Magic bytes, MIME, size caps, decompression guards, path traversal, owner scoping, no PII in logs, prompt-injection guards |
| Reproducible benchmark | ✅ | `generate_real_world_corpus.py` (deterministic) + `run_real_world_benchmark.py --label` (cold cache, LLM disabled) |

## Deployment

```powershell
# Windows dev
cd backend
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m pytest tests/ -q

# Ubuntu VPS (production)
docker compose up -d --build
# or: deploy/nct-api.service (systemd) + deploy/nginx.conf (reverse proxy) + deploy/backup.sh
```

No new env vars required. Tesseract must be installed on the VPS for scanned-PDF support (`apt install tesseract-ocr`); extraction degrades gracefully with `ocr_unavailable` warnings when absent (verified).

## Operational notes

- **VPS memory**: default path loads no heavy ML models (Tesseract is a subprocess). Concurrency semaphore defaults to 2 (`MAX_CONCURRENT_EXTRACTIONS`) — safe for 4 GB RAM; raise only after load testing.
- **OCR latency**: scanned docs ~3 s/page (Tesseract). For throughput, keep OCR budget (8 pages/doc) and consider the PaddleOCR A/B (research doc §4) — adopt only if benchmark wins.
- **Cache**: SHA-256 content cache (30 min TTL) avoids re-extraction of identical uploads.
- **Monitoring**: `extraction_status`, `quality_report.quality_status`, and `warnings[]` are returned on every extraction — surface NEEDS_REVIEW/UNRESOLVED in ops dashboards.

## Known gaps (documented, not hidden)

1. **Multilingual OCR**: language detection works; Tesseract language-pack routing not yet implemented (Hindi/Bengali). Benchmark-gated next step.
2. **Optional engines not installed/tested here**: PaddleOCR, Docling, pdfplumber — evaluated in research doc, adoption gated on benchmark.
3. **Handwriting/charts**: not supported (no measured fixtures).
4. **Legacy .doc**: text-stream recovery only.
5. **Low-quality scans**: some field loss is inherent; transparent `uncertain`/`missing` states instead of fabrication.
6. **`pillow` not pinned** in requirements.txt (implicit dependency) — recommend adding.
7. **`/interviews/analyse-resume` MIME validation** lighter than studio endpoint — recommend unifying via `security.validate_uploaded_file`.

## Acceptance criteria status (mission §17)

All 17 criteria met or explicitly documented as gaps. No advanced model was installed, tested, or adopted without measurement; no metric is claimed without a benchmark run; fields that cannot be extracted reliably return transparent uncertainty states.