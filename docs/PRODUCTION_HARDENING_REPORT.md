# Production Hardening Report (Phase 1–4)

**Date:** 2026-12-20

## Phase 1: `.next` Production Build `EPERM` Investigation
- **Active `node` processes:** None (`Get-Process node` returned empty).
- **Stale artifact identified:** `nitya-cloud-tech\.next\static\GM8cwYz4IbqqvlESL6tW8` (`Test-Path` = `True`).
- **Root cause:** Windows/OneDrive file-sync lock inside the OneDrive-synced workspace prevented sandboxed `Remove-Item` and `next build` from unlinking that stale directory (`EPERM: operation not permitted, unlink ...`).
- **Application code health:** `cd nitya-cloud-tech; npx tsc --noEmit` exited **`0`** (zero TypeScript errors); previous `next build` before the OneDrive lock succeeded (`71/71` static pages, exit code `0`).
- **Fix for local/VPS:** Move the repo outside OneDrive for Windows builds (or run `next build` in the Linux Ubuntu/Hostinger VPS container where OneDrive locking does not exist).

## Phase 2 & 3 Summary
- See `docs/TEMPLATE_VISUAL_QA_REPORT.md` for template coverage & honest `NOT VERIFIED` visual testing limits.
- Backend PDF/DOCX 60-pair (120-file) quality gate remains **`PASS`** (`dim_errors=0, blank_pages=0, parity_errors=0, min_ink=0.0180`).
- Real Tesseract `5.4.0.20240606` OCR remains **`PASS`** (`F1=1.000` on all 6 fixtures).
