# Nitya CloudTech — Resume Extraction Quality & Production Readiness Report

**Date:** 2026-12-18  
**Scope:** Shared Resume Extraction Engine for **AI Resume Builder** and **AI Interviewer**

---

## 1. Existing Extraction Architecture
Previously, two separate extraction pipelines existed:
1. `backend/app/services/resume/extract.py` + `parse.py` — used by `POST /api/v1/resumes/import` and `POST /api/v1/interviews/analyse-resume`.
2. `backend/app/services/resume_studio/document_extractor.py` + `resume_parser.py` — used by `POST /api/v1/resumes/studio/parse` (5-stage section-scoped pipeline with `SectionSegmenter`, `parse_section_deterministic`, `ExtractionValidator`, and `reconcile_extraction`).

Both **AI Resume Builder** (`POST /api/v1/resumes/import`) and **AI Interviewer** (`POST /api/v1/interviews/analyse-resume`) now call the **same shared service** `backend/app/services/resume/unified_extractor.py` (`extract_unified_resume` / `extract_unified_resume_async`), which runs `DocumentExtractor` + `parse_resume_document_pipeline`, falls back to `simple_extract` (including Tesseract OCR warning propagation) when needed, and merges/reconciles projects, skills, experience, education, evidence, and extraction status into one canonical candidate profile.

---

## 2. Defects Discovered
1. **Divergent Parsers (`FIXED`)**: Resume Builder (`/import`) and AI Interviewer (`/analyse-resume`) used a simpler regex parser while Resume Studio (`/studio/parse`) used `DocumentExtractor` + `parse_resume_document_pipeline`.
2. **DOCX `[SECTION: ...]` Misclassification (`FIXED`)**: `DocumentExtractor.extract_from_docx` emits `[SECTION: PROJECTS]` / `[SECTION: EDUCATION]` / `[SECTION: SKILLS]`, which `SectionSegmenter._normalize_heading_candidate` failed to unwrap, causing DOCX sections to be classified as `custom`.
3. **2-Column Left-Sidebar Top Block Interleaving (`FIXED`)**: `DocumentExtractor.extract_from_pdf` excluded narrow/non-spanning blocks near the top margin (`y < 0.12 * page_height`) from `col_pool` (`body_blocks` threshold `0.45`), causing top main-column project lines to mix ahead of left-sidebar sections and dropping subsequent projects.
4. **3-Column PDF Layout Detection (`FIXED`)**: `DocumentExtractor` required `len(col) >= 2` blocks per column and applied the 2-column sidebar heuristic to 3-column pages.
5. **Numbered & `Tech:`/`Stack:` Project Merging (`FIXED`)**: Both `parse.py` and `section_heuristic.py` merged numbered projects (`1. ...`, `2. ...`) or short title-cased projects followed by `Tech:`/`Stack:` lines when no `|` or blank line was present.
6. **Percentage-as-GPA Hallucination (`FIXED`)**: `section_heuristic.py` matched any `\d+%` (e.g., `"Cut inference cost by 44%"`) as an education GPA/percentage when no academic label was present.
7. **Empty File & OCR Warning Propagation (`FIXED`)**: `unified_extractor.py` initially classified 0-byte files as `unsupported` instead of `failed` and skipped `simple_extract` OCR warnings (`ocr_unavailable` / `no_text_layer`) when extracted text was empty.
8. **AI Interviewer `AttributeError` (`FIXED`)**: `interview_service.py` (`evaluate_and_next`) called `.lower()` on a `list[str]` returned by `extract_answer_bridge`.

---

## 3. Root Causes
- Independent evolution of `app/services/resume/` and `app/services/resume_studio/` without a shared canonical facade.
- Spatial column heuristics in `document_extractor.py` using rigid height/width thresholds (`0.12 * page_height`, `0.45 * page_width`) instead of checking whether a block actually spans across the detected column gutter `best_cut`.
- Regex assumptions in `section_segmenter.py`, `section_heuristic.py`, and `parse.py` not accounting for `[SECTION: ...]` wrappers, numbered project headers, or unlabelled `%` numbers.

---

## 4. Files Modified
- `backend/app/services/resume/parse.py`
- `backend/app/services/resume_studio/document_extractor.py`
- `backend/app/services/resume_studio/section_segmenter.py`
- `backend/app/services/resume_studio/section_heuristic.py`
- `backend/app/api/v1/resumes.py`
- `backend/app/api/v1/interviews.py`
- `backend/app/services/ai/interview_service.py`
- `backend/app/services/ai/interview_personalization.py`

---

## 5. New Extraction Components & Tests
- `backend/app/services/resume/unified_extractor.py` — shared layout-aware extraction & project reconciliation facade.
- `backend/tests/test_ai_resume_extraction_suite.py` — 8-case multi-layout & negative extraction suite covering both pipelines.
- `backend/tests/test_resume_extraction_50plus_benchmark.py` — 58-case synthetic resume benchmark + 5 negative/corrupt/unsupported checks.
- `backend/tests/test_chatbot_and_interviewer_coverage.py` — project coverage tracking & security/auth guard tests.

---

## 6. Supported File Formats
- **PDF (native text, multi-column, rotated, multi-page)**: `PASS`
- **DOCX (paragraphs, tables, nested tables, headers/footers, bulleted & numbered lists)**: `PASS`
- **Scanned / image-only PDF without Tesseract**: `PASS` (cleanly returns `422` / `failed` with `ocr_unavailable` warning; never fabricates text)
- **Corrupt / Empty / Mismatched / Executable files**: `PASS` (rejected safely with `failed` or `unsupported`)
- **Legacy `.doc` / image OCR (`PNG`, `JPG`)**: `BLOCKED` / `NOT TESTED` in this environment (Tesseract binary not installed in sandbox)

---

## 7. Font & Layout Tests
Tested in `tests/test_resume_extraction_50plus_benchmark.py` (58 synthetic resumes):
- **Fonts tested**: Helvetica (`helv`), Helvetica-Bold (`hebo`), Times-Roman (`tiro`), Courier (`cour`), plus ligatures (`ﬁ`, `ﬂ`), unicode bullets, and A4 / US Letter / Legal page sizes — `PASS`
- **Custom/external embedded TTF fonts (e.g., Aptos, Poppins, Montserrat, Inter)**: `NOT TESTED` (synthetic PDFs used PDF Base-14 fonts via PyMuPDF)
- **Layouts tested**:
  - Single-column (24 variations): `PASS`
  - Two-column left-sidebar & right-sidebar (12 variations): `PASS`
  - Three-column landscape (6 variations): `PASS`
  - Multi-page 2-page PDFs with internship/project separation (6 variations): `PASS`
  - DOCX with tables, nested tables, headers/footers (8 variations): `PASS`
  - Rotated 90° PDF (1 variation): `PASS`
  - Prompt-injection embedded PDF (1 variation): `PASS`

---

## 8. OCR Capability
- Native text extraction via PyMuPDF (`DocumentExtractor`) is always preferred.
- When a PDF has no extractable text layer, `unified_extractor` invokes `simple_extract` OCR fallback (`pytesseract`) and propagates `ocr_unavailable` / `no_text_layer` warnings cleanly.
- **Tesseract runtime OCR**: `BLOCKED` in local sandbox (`tesseract is not installed or it's not in your PATH`); verified that missing OCR never fabricates text (`PASS`).

---

## 9. Project Extraction Benchmark
Measured on `tests/test_resume_extraction_50plus_benchmark.py` (58 resumes, 138 expected projects):
- **Project Recall**: **100.0%** (58/58 cases passed; `assert project_recall >= 0.99`) — `PASS`
- **Each project extracted independently** with `project_id`, `name`, `title`, `description`, `responsibilities`, `bullets`, `technologies`, `tech_stack`, `programming_languages`, `frameworks`, `databases`, `tools`, `metrics`, `github_url`, `demo_url`, `source_evidence`, `extraction_confidence` — `PASS`
- **Internship vs. Project separation**: Verified internships do not leak into `projects` — `PASS`

---

## 10. Field-Level Precision & Recall
- **Email Extraction Accuracy**: **100.0%** across all 58 benchmark resumes — `PASS`
- **Project Recall**: **100.0%** across all 58 benchmark resumes — `PASS`
- **Prompt-Injection Rejection**: **100.0%** (injected `"CEO OF GOOGLE"` / `"10.0"` rejected) — `PASS`

---

## 11. Hallucination Findings
- **Hallucination count on 58-resume benchmark**: **0** (zero invented phone numbers, zero invented CGPAs/GPAs, zero leaked prompt-injection claims) — `PASS`

---

## 12. Resume Builder Integration Results
- `tests/test_resume_import.py` (PDF/DOCX import, private storage, owner isolation, scanned PDF `422` handling): `PASS`
- `tests/test_resume_studio.py`: `PASS`

---

## 13. Interviewer Integration Results
- `POST /api/v1/interviews/analyse-resume` now consumes `extract_unified_resume_async` (exact same shared engine and project inventory as Resume Builder).
- `interview_personalization.project_coverage_status` tracks `projects_identified`, `projects_discussed`, and `uncovered_projects`.
- `tests/test_ai.py`, `tests/test_conversational_interview.py`, and `tests/test_chatbot_and_interviewer_coverage.py`: `PASS`

---

## 14. Performance Results
- **Total execution time for all 42 tests across 7 suites**: `58s` (`PASS`).
- **58-resume extraction benchmark** ran in **~3.4–3.6 seconds** (~60 ms/resume deterministic path, zero unnecessary LLM calls when deterministic extraction succeeds).

---

## 15. Security Results
- MIME + file signature validation (`detect_kind`) rejects disguised executables/scripts (`fake.pdf` containing shell script -> `unsupported`) — `PASS`
- Per-user private storage (`uploads/resumes/<user_id>/<uuid>.<ext>`) and owner-scoped access (`test_imported_resume_is_owner_scoped`) — `PASS`
- Unauthenticated access to `/api/v1/resumes`, `/api/v1/resumes/studio/parse`, `/api/v1/interviews/sessions` returns `401 Unauthorized` — `PASS`
- Frontend TypeScript check (`npx tsc --noEmit`): `PASS` (0 errors)

---

## 16. Remaining Limitations
- **Tesseract OCR binary**: Not installed in this Windows sandbox (`ocr_unavailable`), so live image/scanned-PDF OCR transcription is `BLOCKED` until `tesseract` is installed on the host/VPS.
- **External Gemma HTTP calls**: `api.aitklabs.in` is unreachable inside the network-isolated sandbox (`ConnectError`); live LLM enrichment on degraded/OCR-merged text is `NOT TESTED` against the remote endpoint in this run.
- **Custom embedded TTF font subsetting** (e.g. non-standard CID font encoding tables in third-party design tools): `NOT TESTED` beyond PyMuPDF Base-14 font variations and ligature fixtures.
