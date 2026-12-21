# OCR & Layout Engine Report

**Date:** 2026-12-21 · Engine under test: `backend/app/services/resume/ocr.py` + `backend/app/services/resume_studio/document_extractor.py`.

## Current engine (verified)

| Aspect | Implementation | Status |
|---|---|---|
| OCR engine | Tesseract 5.4.0 (verified installed on dev machine; `TESSERACT_CMD` env override → `shutil.which` → candidate paths) | ✅ Active |
| Render | PyMuPDF `get_pixmap(dpi=200)` (180 in production env) | ✅ |
| Preprocessing | PIL upscale when <1200px wide; contrast enhance; oversized guard (8000px / 25MP decompression-bomb limit) | ✅ |
| Rotation | OSD auto-rotate retry (`--psm 1` + OSD), 90/180/270 handled | ✅ Verified by `scanned_1p_rot90/rot270` fixtures |
| Timeouts | Per-page 15s default (`OCR_DEFAULT_TIMEOUT`), `ocr_timeout` → `ocr_failed` warning, never fabricates text | ✅ Verified by `test_ocr_integration` |
| Page budget | `MAX_OCR_PAGES=20`, per-doc OCR budget; `OCR_PAGE_BUDGET` warning when exceeded | ✅ |
| Routing | OCR only when native text < `OCR_MIN_NATIVE_CHARS=40` per page; digital PDFs skip OCR entirely (mock-verified) | ✅ |
| Provenance | Per-page method (`native`/`ocr`/`hybrid`), confidence, char_count, status | ✅ |
| Multilingual | `detect_language` reports Devanagari/Bengali/Arabic/CJK/Latin; **OCR routed `eng` only** | ⚠️ Gap — see next steps |

## Layout analysis (verified)

| Capability | Implementation | Verified by |
|---|---|---|
| 2-column detection | Gutter-based dynamic cut (coverage scan, any split ratio 30/70–70/30), adapted MIT code | `two_col_left/right_sidebar` fixtures |
| 3-column detection | Fixed-threshold col1/col2/col3 with span + density checks | `three_col` fixtures |
| Sidebar-first reading | `right_sidebar_first` / `sidebar_side` → sidebar blocks before main | Stage C/D fix verified via diag (left_col contains full main sequence) |
| Wide-block column assignment | Overlap-based assignment for blocks crossing the cut (Stage C fix) | `test_right_sidebar_projects_separated_from_experience` |
| Header/footer bands | Top-band filtering (y < 11%, height ≤ 12%, width > 40%) + bottom spanning zone | `single_col_header_footer` |
| Heading merge recovery | Heading normalization splits trapped headings out of content blocks (Stage C/D fix) | Verified: PROJECTS heading independent in right-sidebar PDF |
| Hidden text | White-on-white / <2pt / off-page text filtered | `test_document_intelligence` |
| Tables | DOCX → structured rows; PDF pipe-delimited rows → `TableIR` (Stage D) | `docx_table` fixtures |
| Hyperlinks | PDF link annotations recovered into contact (LinkedIn/GitHub/website) | `single_col_hyperlink` |

## Measured OCR performance (108-doc corpus, Tesseract present)

- Scanned PDFs: 9/10 pass (avg 3285 ms/doc — OCR-bound).
- Images (PNG/JPEG/WEBP): 13/14 pass (avg ~1100–2300 ms/doc).
- Mixed native+scanned: 2/2 pass (avg 1953 ms/doc).
- Rotated scans (90/270): all pass via OSD.
- Low-quality scan (JPEG q=45): soft failure on experience extraction — OCR diacritic/character loss; diacritic-tolerant scoring added (Stage C).

## Recommendations (gated by benchmark, not adopted blindly)

1. **Multilingual OCR packs**: install `tesseract-ocr-hin`/`-ben`, route `detect_language` result to `ocr_image(lang=...)`. Gate: add Hindi/Bengali fixtures, measure before claiming coverage.
2. **PaddleOCR PP-OCRv6 (Apache-2.0)**: A/B vs Tesseract on the scanned/image subset (19 docs). Adopt only if accuracy or multilingual coverage wins within the 4 GB VPS RAM budget (measure RSS via `scripts/measure_linux_rss.py`).
3. **pdfplumber (MIT)** for PDF table structure → `TableIR` cells. Low-risk, small dep.
4. **Deskewing/denoising**: current OSD rotation covers the measured failures; add deskew only if a future fixture shows skew failures.
5. **Docling / PaddleOCR-VL / LayoutLMv3**: rejected for default path (dep weight / RAM / fine-tuning burden) — see `ADVANCED_EXTRACTION_TECHNIQUES_RESEARCH.md` for the full comparison and adoption gates.

## Known limitations (honest)

- Handwriting not recognized (Tesseract `eng` print-focused; PaddleOCR-VL would be needed — not installed/tested here).
- Chart/skill-bar values not quantified (no chart parsing).
- DOC legacy (.doc) recovery is text-stream only (no layout fidelity).
- OCR budget can truncate very long scanned documents (warning emitted, extraction still partial — by design).