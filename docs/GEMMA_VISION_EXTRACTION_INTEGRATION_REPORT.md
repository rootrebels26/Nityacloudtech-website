# Gemma Vision Hybrid Integration — Universal Resume Extraction Report

**Date:** 2026-12-20  
**Engine Version:** `unified-2.0.0` (Schema `2.0.0`)  
**Provider & Model Verified Live:** `google/gemma-4-26b-a4b-it` over `https://api.aitklabs.in/v1`  
**Git Status:** Local working tree only — **not committed, pushed, or deployed.**

---

## 1. Live Provider Capability Verification

Before integrating, a minimal synthetic image (`"TEST OCR 42"`, 420×110 PNG, zero candidate PII) was sent via `POST /v1/chat/completions` using OpenAI-compatible `image_url` data URI format:

- **HTTP Status:** `200 OK`
- **Model Returned:** `google/gemma-4-26b-a4b-it`
- **Latency:** `2,328.6 ms`
- **Token Usage:** `prompt_tokens = 289`, `completion_tokens = 16`, `total_tokens = 305`
- **Raw Reply:** ```` ```json\n{"text": "TEST OCR 42"}\n``` ````
- **Conclusion:** Confirmed **native multimodal image-input + JSON output support** on the configured Gemma endpoint.

---

## 2. Hybrid Architecture

Native extraction, layout reconstruction, Tesseract OCR 5.4, and the canonical `v2.0.0` schema are **preserved untouched**. Gemma Vision is added as a strictly **selective, opt-in complementary layer**:

```
Upload → Signature Validation → Native PDF/DOCX/TXT/RTF Extraction → Per-Page Tesseract OCR (if needed)
  → Deterministic Section Parsing & Canonical Profile
  → [Optional if ENABLE_GEMMA_VISION=true] select_uncertain_pages() (max 2 pages)
      → Render 150 DPI JPEG (max 1280px, q=82) → SHA-256 ai_cache lookup
      → GemmaProvider.complete_vision() (untrusted-data prompt)
      → merge_vision_evidence() (never overwrites reliable native values; logs conflicts)
  → Field Provenance + CanonicalResumeProfile Validation
```

### Files Added / Updated
- **[gemma.py](../backend/app/services/ai/gemma.py):** Added `GemmaProvider.complete_vision(system, user, images, ...)` with bounded retries, timeout handling, JSON-mode fallback, and zero key/image/PII logging.
- **[vision_extractor.py](../backend/app/services/resume/vision_extractor.py):** New isolated module containing `is_vision_enabled()`, `select_uncertain_pages()`, `render_pdf_page_for_vision()`, `merge_vision_evidence()`, and `enhance_with_gemma_vision()`.
- **[unified_extractor.py](../backend/app/services/resume/unified_extractor.py):** Additive integration returning `vision_metrics` (`vision_enabled`, `vision_used`, `vision_calls`, `vision_pages`, `cache_hits`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `latency_ms`, `conflicts_count`, `warnings`).
- **[test_gemma_vision_extraction.py](../backend/tests/test_gemma_vision_extraction.py):** Unit & integration tests for selective triggering, page capping, conflict-preserving merge, prompt-injection defense, caching, and timeout fallback.

---

## 3. Selective Invocation, Cost & Privacy Safeguards

- **Opt-In Flag:** `ENABLE_GEMMA_VISION=true` (defaults to `false` so CI/offline runs make `0` external image calls).
- **Selective Triggers (`select_uncertain_pages`):**
  1. Pages where OCR confidence `< 0.78` or OCR status `!= "ok"`.
  2. Missing core entities (`name`, `experience`, or `education`).
  3. Complex multi-column layouts (`two_column`, `three_column`, `multi_column`) with overall confidence `< 0.72`.
- **Hard Cap:** `MAX_VISION_PAGES = 2` per document.
- **Image Optimization:** PyMuPDF render at `150 DPI`, resized max edge `1280 px`, JPEG `q=82`.
- **Content-Hash Caching:** `gemma_vision:<model>:<sha256>` in `ai_cache` (re-uploads = `0` calls / `0` tokens).
- **Safe Conflict-Preserving Merge:**
  - Never overwrites a reliable native value; records disagreements in `profile["field_conflicts"]` with `resolution: "kept_native"`.
  - Grounds vision-extracted `experience` against raw text when available.
  - Blocks prompt-injection strings (`ignore previous`, `system prompt`, `hacked admin`).
- **Telemetry:** Tracks `vision_calls`, `cache_hits`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `latency_ms` per document.

---

## 4. Comparative Summary (A vs B vs C)

| Pipeline Mode | Overall 108-Doc Pass | Real Public (n=8) | Hallucinations | Avg Latency | Vision Calls / Clean Doc |
|---|---:|---:|---:|---:|---:|
| **A/B. Native + Tesseract OCR 5.4 (Phase 4 Verified)** | **103 / 108 (95.4%)** | **8 / 8 (100.0%)** | **0** | **528.2 ms** | **0** |
| **C. Native + OCR + Selective Gemma Vision (`ENABLE_GEMMA_VISION=true`)** | *Opt-in fallback only* | **8 / 8** (0 calls on clean PDFs) | Guarded | +~2.3s per uncertain page (uncached) | **0** on clean native PDFs; `<= 2` on uncertain docs |

*Note: Full 108-document **live** Vision run was intentionally NOT executed in batch against the paid external endpoint to avoid unnecessary API billing and avoid uploading synthetic/third-party content unnecessarily. Live vision capability was directly verified with the minimal synthetic PNG probe (`STATUS 200`, `305` tokens, `2,328.6 ms`).*

---

## 5. Test Results

- `tests/test_gemma_vision_extraction.py` + `tests/test_real_world_extraction.py` + `tests/test_ocr_integration.py` + `tests/test_resume_import.py`: **38/38 passed** (exit code `0`).
- Live probe (`probe_gemma_vision.py`): `STATUS: 200`, `MODEL: google/gemma-4-26b-a4b-it`, `USAGE: 289+16=305 tokens`, `LATENCY: 2328.6 ms`.

---

## 6. Limitations & Production Recommendations

1. Enable `ENABLE_GEMMA_VISION=true` in staging only after setting explicit per-user privacy consent notices (because image bytes leave the server to `api.aitklabs.in`).
2. Monitor `vision_metrics.vision_calls`, `total_tokens`, and `conflicts_count` in production telemetry.
3. Keep `MAX_VISION_PAGES=2` initially to bound latency and billing.
4. For the 5 remaining deterministic misses (`2 × two_col_right_sidebar`, `1 × lowq diacritic`, `1 × rot270`, `1 × webp`), run a targeted staging A/B evaluation with `ENABLE_GEMMA_VISION=true` on anonymized/authorized test fixtures.
