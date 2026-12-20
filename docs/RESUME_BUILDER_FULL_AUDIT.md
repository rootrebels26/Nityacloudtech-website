# Nitya CloudTech AI Resume Builder — Full Architecture & QA Audit

**Date:** 2026-12-20  
**Scope:** End-to-end audit of extraction, OCR, canonical schema, AI services, frontend editor/templates, PDF/DOCX export, security, and verified tests.  
**Database:** Existing MySQL architecture preserved (no migrations executed).

---

## 1. Actual Discovered Architecture

### Frontend (`nitya-cloud-tech/src/Components/ai-resume-builder/`)
- **Route:** `/dashboard/ai-resume-builder` (authenticated dashboard route)
- **Templates:**
  - `engine/templatesList.js`: **130** unique user-facing templates across **13 categories** (`aiml`, `ats`, `business`, `creative`, `data`, `developer`, `executive`, `infra`, `lead`, `maang`, `minimalist`, `modern`, `student`), plus 14 category filter IDs.
  - `engine/templateRegistry.js`: **240** `"id"` occurrences (**143** unique IDs including category headers, 100 Canva-inspired role templates, and pro layout variants).
- **Preview Renderer:** `engine/DynamicResumeCanvas.jsx` (all **13/13** canonical sections bound after fixing `internships`, `volunteerExperience`, and `{ sectionTitle, items }` `customSections`).
- **Exporters:**
  - `engine/pdfService.js`: 1:1 physical pixel (`3×` DPI) snapshot of `.resume-a4-page` into `jsPDF` with exact A4 (`210 × 297 mm`) / Letter (`215.9 × 279.4 mm`) dimensions, invisible searchable ATS text layer, and clickable PDF hyperlink annotations.
  - `engine/docxService.js`: Editable native `.docx` export with explicit A4/Letter `page.size`, `keepNext: true` on headings, and synchronized `line` spacing.
- **Styling:** `resume-studio.css` (Google Fonts import, `.resume-a4-page`, one-page calibration mode, print rules).

### Backend (`backend/app/`)
- **Shared Extraction Pipeline (used by both AI Resume Builder & AI Interview Coach):**
  - `app/api/v1/resumes.py` and `app/api/v1/interviews.py` both call `extract_unified_resume`.
  - `app/services/resume/unified_extractor.py`: Shared orchestration, SHA-256 byte cache, `MAX_UPLOAD_BYTES = 10 MB`, magic-byte/extension signature checks, deep deterministic project extraction, PDF hyperlink annotation recovery, font-size `header_name_hint` fallback, chunked LLM enrichment (`max_chunks=8`) with explicit `chunk_coverage` (`chunks_total`, `chunks_processed`, `unprocessed_chars`), and canonical validation.
  - `app/services/resume/schema.py`: Versioned Pydantic v2 schema (`SCHEMA_VERSION = "2.0.0"`, `ENGINE_VERSION = "unified-2.0.0"`), `CanonicalResumeProfile` (`extra="allow"`), `FieldProvenance`, `CanonicalProject`, and `build_field_provenance()`.
  - `app/services/resume/ocr.py`: Page-level OCR using **PyMuPDF + Pillow + pytesseract + Tesseract `5.4.0.20240606`** (no Poppler), gentle contrast enhancement (`ImageEnhance.Contrast(1.15)`), automatic Tesseract OSD rotation recovery, per-page timeout (`15s`), `MAX_OCR_PAGES=20`, `MAX_IMAGE_DIM=8000`, `MAX_IMAGE_PIXELS=25_000_000`, and zero resume text logged.
  - `app/services/resume_studio/document_extractor.py`: Spatial layout reconstruction (single/two/three-column + header-band guard) propagating `ocr_used`, `page_provenance`, `extraction_method`, `confidence`, `status`, and `partial` directly into `unified_extractor`.
  - `app/services/resume/export.py`: Unified `PAGE_WIDTH_MM`/`PAGE_HEIGHT_MM`/`PAGE_MARGIN_PT`/`TEMPLATE_DESIGN_TOKENS` for server-side `classic`, `modern`, and `minimal` PDF & DOCX exports with optional 14-section parity and `break-inside: avoid` pagination protection.
- **AI Provider:** `google/gemma-4-26b-a4b-it` via `https://api.aitklabs.in/v1` (configured in `backend/.env`, no keys printed/exposed).

---

## 2. Verified Defects Fixed During Audit

1. **`DynamicResumeCanvas.jsx` dropped 3 sections across all templates:** Added `renderInternships()`, `renderVolunteer()`, and support for canonical `{ sectionTitle, items }` in `renderCustomSections()`.
2. **`DocumentExtractor` swallowed OCR provenance:** Propagated `ocr_used`, `page_provenance`, `extraction_method`, `confidence`, `status`, and `partial` without re-running OCR.
3. **`ocr.py` `autocontrast(cutoff=1)` wiped out JPEG-scanned Page 2 text:** Replaced with gentle `Contrast(1.15)` → `F1` jumped from `0.761` to `1.000`.
4. **`ocr.py` failed on 90°-rotated scans:** Added Tesseract OSD auto-rotation recovery → `F1` jumped from `0.000` to `1.000`.
5. **`export.py` trailing single-bullet spillover pages:** Wrapped `Education`, `Certifications`, and `Achievements` in `break-inside: avoid` blocks → low-ink trailing pages dropped from `11` → `3` → `0`.
6. **Frontend `docxService.js` defaulted to US Letter:** Added explicit A4/Letter `page.size`, `keepNext: true`, and `line` spacing tokens.
7. **`unified_extractor.py` silent truncation & upload guard:** Expanded `_chunk_resume_text` to `max_chunks=8` with explicit `_chunk_coverage` and `partial` flagging, and enforced `MAX_UPLOAD_BYTES = 10 MB`.

---

## 3. Verified Test Evidence

| Verification | Result | Exit Code |
| :--- | :--- | :---: |
| Backend regression (`test_ocr_integration`, `test_universal_benchmark_100`, `test_export_sync`, `test_ai_resume_extraction_suite`, `test_ai`) | **`38 passed`** | `0` |
| 100-resume synthetic benchmark | `schema_ok=100/100`, `email_acc=1.000`, `phone_acc=1.000`, `project_recall=1.000 (235/235)`, `0` hallucinations, `avg_ms=76.6ms` | `0` |
| 8 real-world public GitHub PDFs (`Awesome-CV`, `RenderCV` x5, `sb2nov`) | `8/8` valid v2.0.0 with accurate names & emails | `0` |
| Real Tesseract `5.4.0.20240606` OCR (6 fixtures: 1p/2p scanned PDF, mixed PDF, PNG, JPEG, 90° rotated) | **`P=1.000, R=1.000, F1=1.000`** on all 6 fixtures; all 5 failure modes passed | `0` |
| Live Gemma API (`google/gemma-4-26b-a4b-it`) | `LIVE_STATUS: OK`, `3193.1 ms`, `60` tokens, valid JSON | `0` |
| 60-pair (120-file) PDF + DOCX export quality gate | `dim_errors=0`, `blank_pages=0`, `parity_errors=0`, `min_ink=0.0180` | `0` |
| Long-document chunk coverage (1–20 chunks) & malformed JSON recovery | `ALL_BLOCKER_CHECKS_PASSED` | `0` |
| Frontend production build (`next build`) | Next.js `16.1.6` Turbopack, `71/71` static pages | `0` |

---

## 4. Remaining Honest Limitations

- **Live visual screenshot diffing across all 130 frontend templates:** `NOT VERIFIED` (requires authenticated interactive browser session against running servers).
- **Rendered DOCX visual comparison in Word/LibreOffice:** `NOT VERIFIED` (LibreOffice not installed; headless Word COM hung after 60s).
- **Live HTTP 429 / 5xx fault injection against remote Gemma endpoint:** `NOT VERIFIED` (normal completion verified; malformed JSON/empty/truncated recovery verified offline).
- **Production VPS OCR install:** Local Windows has Tesseract `5.4.0.20240606`; Ubuntu/Hostinger VPS still requires `sudo apt-get update && sudo apt-get install -y tesseract-ocr tesseract-ocr-eng`.
