# Export Quality Report (PDF & DOCX)

**Date:** 2026-12-20

## 1. Unified Design Tokens & Fixes
- **Backend `export.py`:** One canonical `PAGE_WIDTH_MM=210.0`, `PAGE_HEIGHT_MM=297.0`, `PAGE_MARGIN_PT=42.0`, and `TEMPLATE_DESIGN_TOKENS` dict (`classic`, `modern`, `minimal`). Added `keep_with_next=True`, native `w:pBdr` heading rules, `break-inside: avoid` on `Education`/`Certifications`/`Achievements` (fixing single-bullet spillover pages), and optional 14-section parity (`internships`, `publications`, `volunteerExperience`, `languages`, `customSections`).
- **Frontend `docxService.js`:** Explicit A4 (`11906×16838` twips) / Letter (`12240×15840` twips) `page.size`, `keepNext: true` on section headers, and `line` spacing synchronized with `preferences.lineHeight`.
- **Frontend `pdfService.js`:** Propagated computed `color` and `letterSpacing` onto the 1:1 physical-pixel (`3×` DPI) capture sandbox and cloned `.resume-a4-page` sheet, retaining the invisible searchable ATS text layer and clickable PDF links.

## 2. Verified Test Results
- **60-Pair (120-File) Quality Gate (`20` datasets × `classic`, `modern`, `minimal`):**
  `dim_errors=0 | blank_pages=0 | parity_errors=0 | min_ink=0.0180 | max_ink=0.0820` (exit code `0`; low-ink trailing spillover pages reduced `11 → 3 → 0`).
- **14-Section Backend Parity Check:** `OVERSIZED_AND_14_SECTION_PARITY_OK` (exit code `0`).
- **`tests/test_export_sync.py`:** `4 passed` (exit code `0`).
- **Raster Artifacts:** Saved in session scratch directory `quality_gate/` (`ds00_classic.png`, `ds00_modern.png`, `ds00_minimal.png`, `diff_classic_vs_modern.png`).

## 3. Remaining Limitations
- **Visual DOCX rendering in Word/LibreOffice:** `NOT VERIFIED` (LibreOffice not installed; headless Word COM hung after 60s).
- **Live browser `.resume-a4-page` screenshot diff across all 130 templates:** `NOT VERIFIED` (requires authenticated interactive browser session against running servers).
