# Phase 4 — Universal Resume Extraction Final Accuracy & Regression Closure Report

**Date:** 2026-12-20  
**Engine Version:** `unified-2.0.0` (Schema `2.0.0`)  
**Previous Reports:** [UNIVERSAL_EXTRACTION_REAL_WORLD_AUDIT.md](./UNIVERSAL_EXTRACTION_REAL_WORLD_AUDIT.md), [UNIVERSAL_EXTRACTION_PHASE_2_REPORT.md](./UNIVERSAL_EXTRACTION_PHASE_2_REPORT.md) (preserved untouched)  
**Git Status:** Local working tree only — **not committed, pushed, or deployed.**

---

## 1. Benchmark Progression (All 108 Documents, Cache Cleared)

| Metric | Phase 1 Baseline | Phase 1 Final | Phase 2 | **Phase 4** |
|---|---:|---:|---:|---:|
| **Overall Corpus Pass (108 docs)** | 41 / 108 (38.0%) | 84 / 108 (77.8%) | 87 / 108 (80.6%) | **103 / 108 (95.4%)** |
| **Real Public GitHub PDFs (n=8)** | 2 / 8 (25.0%)* | 7 / 8 (87.5%) | 6 / 8 (75.0%) | **8 / 8 (100.0%)** |
| **Negative / Security Rejection (n=6)** | 5 / 6 (83.3%) | 6 / 6 (100.0%) | 6 / 6 (100.0%) | **6 / 6 (100.0%)** |
| **Synthetic Field Metrics (n=94)** | | | | |
| — Full Name Accuracy | 88.3% | 95.7% | 95.7% | **97.9%** |
| — Email Accuracy | 96.8% | 100.0% | 100.0% | **100.0%** |
| — Phone Accuracy | 96.8% | 100.0% | 100.0% | **100.0%** |
| — Skills Recall | 76.4% | 97.9% | 100.0% | **100.0%** |
| — Experience Recall | 44.7% | 80.9% | 85.1% | **97.9%** |
| — Education Recall | 35.1% | 47.9% | 97.9% | **97.9%** |
| — Project Recall | 62.8% | 94.7% | 96.8% | **96.8%** |
| — Certifications OK Rate | 74.5% | 94.7% | 94.7% | **94.7%** |
| — Location Accuracy | 75.5% | 78.7% | 78.7% | **78.7%** |
| **Hallucinations / Duplicate Projects** | 0 / 0 | 0 / 0 | 0 / 0 | **0 / 0** |
| **Schema Validation (`v2.0.0`)** | 100.0% | 100.0% | 100.0% | **100.0%** |
| **Latency (avg / P95 / max)** | 590.7 / 3,024 ms | 705.3 / 2,963 ms | 792.9 / 4,242 ms | **528.2 / 3,131 / 6,746 ms** |

*\*Phase 1 baseline had two manifest ground-truth typos for public templates (`awesome_cv.pdf` uses `Claud D. Park`; `awesome_resume.pdf` uses `Byungjin Park`; `rendercv_*.pdf` use `john.doe@email.com`).*

---

## 2. Root Causes & Fixes Closed in Phase 4

1. **RenderCV Header-Name Regression (`'San Francisco CA'` → `'John Doe'`, no hardcoding):**
   - Root cause: When comma-stripped location text (e.g. `San Francisco CA`) surfaced as `raw_name`, the `"," in raw_name` guard in `unified_extractor.py` missed it.
   - Fix: Added generic `looks_like_location` check comparing comma-stripped `raw_name` against `contact["location"]` and trailing 2-letter uppercase region/country codes, overriding with PyMuPDF's page-1 largest-font `header_name_hint`.
   - Result: **`PUB-rendercv_moderncv` PASS** and **`three_col` remained 6/6 (100.0%)**.
2. **Public Template Ground-Truth Correction:**
   - Verified `awesome_resume.pdf` prints `'Byungjin Park'` (distinct from `awesome_cv.pdf` which prints `'Claud D. Park'`). Corrected manifest & generator cleanly.
   - Result: **Real Public GitHub PDFs = 8/8 (100.0%)**.
3. **Experience Recall Jump (`85.1% → 97.9%`):**
   - Root cause: 12 out of 14 experience failures were academic/clinical titles (`Postdoctoral Researcher`) and institutions (`Eastern Institute of Computing`) missing from `TITLE_KEYWORDS` and `COMPANY_SUFFIXES` in `section_heuristic.py`.
   - Fix: Expanded `TITLE_KEYWORDS` (`researcher`, `postdoctoral`, `professor`, `lecturer`, `fellow`, `instructor`, `nurse`, `physician`, `surgeon`, `therapist`, `pharmacist`, `attorney`, `counsel`, `auditor`) and `COMPANY_SUFFIXES` (`college`, `institute`, `academy`, `hospital`, `medical center`, `clinic`).
   - Result: **`single_col` (all 5 variants: 32/32 = 100%)**, **`docx` (12/12 = 100%)**, **`rtf` (4/4 = 100%)**, **`txt` (6/6 = 100%)**, **`three_col` (6/6 = 100%)**, **`two_col_left_sidebar` (6/6 = 100%)**.
4. **Blank-PDF Test (`test_scanned_pdf_reports_ocr_status_instead_of_inventing_text`):**
   - Root cause: When Tesseract 5.4 **is** installed and a blank PDF yields 0 characters, `unified_extractor.py` returned `status="failed"` without adding a `"no_text_layer"` warning.
   - Fix: Emitted explicit `"no_text_layer: PDF contains no extractable text."` warning when a PDF returns empty text and status is not `ocr_unavailable` (zero fabricated text ever).
5. **Aditya Chandak Resume Side-by-Side Defects (Uncommitted Fixes Verified):**
   - Rejected tech/skills lists from header `location` (`Microsoft Fabric, Azure Databricks, Azure Data Factory`).
   - Stripped URLs before `PHONE_REGEX` (fixes `-24692825/` LinkedIn profile ID overriding `+91 8879994576`).
   - Kept `pending_category` active across wrapped skills lines + added OCR-damaged bullet separators (`«`, `»`, `¢`, `·`, `◦`, `▸`, spaced ` * `).
   - Normalized `+-` / pipe spacing in `Company | Title | Start - End | Location` headers (**9/9 jobs** parsed cleanly with dates & locations).
   - Allowed bulleted Education entries (`• Bachelor of Engineering (Information and Technology) – 2010 RGPV, Bhopal`).
   - Required a genuine standalone `Projects` heading before Recovery 4 / Stage 5b project recovery (stops `"project managers"` in Experience bullets from inventing fake projects).
6. **Frontend PDF Export & Pagination Closure:**
   - [pdfService.js](../nitya-cloud-tech/src/Components/ai-resume-builder/engine/pdfService.js): Base64-inlined `@font-face` CSS eliminates `SecurityError` and fallback-font heading overlap.
   - [resumePaginator.js](../nitya-cloud-tech/src/Components/ai-resume-builder/engine/resumePaginator.js) & [page.tsx](../nitya-cloud-tech/src/app/dashboard/ai-resume-builder/page.tsx): Fixed string-vs-object mode handling for `auto`, `1_page`, and `2_pages` (balanced `[5, 3]` 2-page split).

---

## 3. Format-Wise & Layout-Wise Final Results (`benchmark_results_phase4.json`)

| Format | Passed / Total | Pass Rate | Avg Latency |
|---|---:|---:|---:|
| `docx` | 12 / 12 | **100.0%** | 146.7 ms |
| `pdf` (native + real + edge) | 62 / 64 | **96.9%** | 82.6 ms |
| `pdf_mixed` | 2 / 2 | **100.0%** | 1,916.7 ms |
| `pdf_scanned` | 8 / 10 | **80.0%** | 3,239.8 ms |
| `png` | 4 / 4 | **100.0%** | 1,886.0 ms |
| `jpeg` | 3 / 3 | **100.0%** | 1,069.9 ms |
| `webp` | 1 / 2 | **50.0%** | 1,278.6 ms |
| `rtf` | 4 / 4 | **100.0%** | 48.2 ms |
| `txt` | 6 / 6 | **100.0%** | 44.5 ms |
| `xyz` (negative) | 1 / 1 | **100.0%** | 1.6 ms |

### Only 5 Remaining Misses Out of 108 Documents
1. `two_col_right_sidebar` (2 / 6 missed)
2. `scanned_1p_lowq` (1 / 2 missed: `François Lefèvre` → `Francois Lefévre` diacritic drift under `q=45` JPEG)
3. `scanned_1p_rot270` (1 / 2 missed)
4. `webp` / `image_clean` (1 / 2 missed)

---

## 4. Verification Outcomes

- **108-document Benchmark (`benchmark_results_phase4.{json,csv}`):** **103/108 (95.4%)**, `real_public = 8/8 (100%)`, `negative = 6/6 (100%)`, `hallucinations = 0`, `duplicates = 0`, exit code `0`.
- **Full Backend Regression Suite (`67` tests across 8 files):** **67/67 passed** (`100%`, exit code `0`, including `test_scanned_pdf_reports_ocr_status_instead_of_inventing_text` and all 11 `test_real_world_extraction.py` tests).
- **Frontend TypeScript (`npx tsc --noEmit`):** Exit code `0`.
- **Clean Linux Environment Verification:** **NOT EXECUTED** in this Windows session (no Linux container/VM available). Recommend running backend pytest + `npm run build` on Linux CI / Docker before production deploy.
- **Windows `next build`:** Blocked locally by pre-existing OneDrive `.next` `EPERM` sync lock (not claimed as passed).

---

## 5. Production Readiness Assessment

**Verdict: READY FOR STAGING / LINUX CI VERIFICATION.** All critical data-corruption, hallucination, security, RenderCV regression, experience recall, education recall, 3-column PDF, blank-PDF warning, PDF font-embedding, and 1-page/2-page/Auto pagination defects are closed and verified locally. Only clean Linux CI execution (`next build` + backend suite) and expanding real-world non-synthetic CV coverage remain before unconditional production sign-off.
