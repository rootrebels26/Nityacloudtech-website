# Extraction Performance & Security

**Date:** 2026-12-21 · Deployment targets: Windows dev + Hostinger VPS (limited RAM, Ubuntu) + Docker.

## Performance (measured, 108-doc corpus)

| Metric | Baseline (audit) | Stage C run | Notes |
|---|---|---|---|
| Avg latency/doc | 477.7 ms | 554.2 ms | OCR-bound docs dominate |
| P95 latency | 2628 ms | 2657.8 ms | |
| Max latency | 4970 ms | 5775.9 ms | scanned_2p / webp OCR |
| Native PDF avg | ~80 ms | 79.9 ms | No OCR → fast path |
| Scanned PDF avg | ~3285 ms | 3285.0 ms | Tesseract-bound |

### Resource controls (verified in code)

- **Bounded concurrency**: `MAX_CONCURRENT_EXTRACTIONS` (default 2, clamped 1–8) semaphore in `unified_extractor` — protects the 4 GB VPS.
- **Page caps**: 50 PDF pages, `MAX_OCR_PAGES=20`, per-doc OCR budget (8) — prevents unbounded OCR time.
- **Image guards**: 8000px max dimension, 25 MP pixel cap (decompression-bomb protection).
- **File size**: 10 MB (`MAX_UPLOAD_MB`), enforced at all three upload endpoints + extractor (`MAX_UPLOAD_BYTES`).
- **Timeouts**: per-page OCR 15s (`OCR_DEFAULT_TIMEOUT`), AI provider `AI_TIMEOUT_SECONDS=60` with `AI_MAX_RETRIES=2` + exponential backoff in the provider layer.
- **Temp cleanup**: `NamedTemporaryFile` in `finally` blocks; no document content in logs (log statements use counts/type names — verified).
- **Caching**: SHA-256 content cache (`ai_cache`, TTL 30 min) — repeated uploads skip re-extraction; benchmark clears cache for honest cold measurements.
- **Load test**: `scripts/run_phase5_load_test.py` (1/2/5/10 concurrent, tracemalloc peak RAM, avg/P50/P95/max, failure rate) — historical target 4 GB RAM; `scripts/measure_linux_rss.py` for Ubuntu RSS measurement.

### Memory notes (honest)

- Heavy ML models are NOT loaded by default (Tesseract is a subprocess, ~50–150 MB during OCR only). PaddleOCR/Docling adoption is benchmark-gated (see research doc) — no heavyweight dependency was added without measurement.
- `pillow` is used for image preprocessing but is **not pinned in `requirements.txt`** — flagged as a deployment gap (fix: add `pillow>=10` to requirements; PyMuPDF + python-docx already pinned).

## Security & privacy (verified)

| Control | Implementation | Verified by |
|---|---|---|
| File-type validation | Magic bytes (`_detect_universal_kind`) — never trusts extension alone | `test_ocr_integration` (MZ exe → unsupported), `fake_exe.pdf` |
| MIME verification | `resume_studio/security.py` allowlist (11 MIME types) + per-extension magic checks | `test_resume_studio` (fake PDF header → 422) |
| Executable rejection | `MZ`, `\x7fELF`, `#!` signatures rejected | negative fixtures |
| Decompression safety | 25 MP pixel cap; DOCX ZIP entry limits via python-docx defaults | `test_ocr_integration` |
| Path traversal | Owner-scoped download: `root in path.parents` guard | `test_resume_import` (intruder → 404) |
| Cross-user access | Ownership checks (`_owned`) on GET/PATCH/DELETE/source | `test_resume_import`, `test_resume_studio` |
| Temp file cleanup | `finally` cleanup in extractor; delete-on-resume-removal for stored originals | code review |
| No PII in logs | Log statements use counts/types, not document content | code review |
| No API keys in source | Keys via env/`backend/.env` (pydantic-settings); none committed | code review |
| Prompt injection | `scan_and_strip_untrusted_lines` + injection patterns in reconciliation; identity fields not hijacked | `prompt_injection.pdf` fixture |
| Error responses | Extraction failures return status codes + generic warnings, not raw personal data | `test_resume_import` (422 VALIDATION_ERROR) |
| Provider data handling | AI calls send resume text to configured provider (documented); offline deterministic fallback available (`AI_LOCAL_FALLBACK`) | config review |

### Gaps / recommendations (documented, not silently fixed)

1. `/interviews/analyse-resume` skips MIME validation (only empty + 10 MB + kind detection) — recommend routing through `security.validate_uploaded_file` for parity.
2. No explicit retention/deletion policy doc for `uploads/resumes/` beyond delete-on-resume-removal — recommend a retention setting.
3. Add `pillow` to `requirements.txt` (currently implicit).
4. Customer resumes are not used for model training (no training pipeline exists) — keep it that way; any future training use needs explicit authorization + policy.

## Deployment instructions (unchanged contracts)

```powershell
# Windows dev
cd backend
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m pytest tests/ -q

# Ubuntu VPS (Docker)
docker compose up -d --build   # docker-compose.yml + backend/Dockerfile + deploy/nct-api.service
```

No new environment variables are required by the Stage C/D/E changes (all additive, backward-compatible).