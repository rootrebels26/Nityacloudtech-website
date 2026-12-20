# AI Resume Builder — Implementation Roadmap

**Date:** 2026-12-20

## Completed (P0 / P1)
- **[P0] Shared v2.0.0 Canonical Schema & Provenance** (`schema.py`, `unified_extractor.py`) — DONE & VERIFIED.
- **[P0] Real Tesseract `5.4.0` OCR + OSD Auto-Rotation + Provenance Propagation** (`ocr.py`, `document_extractor.py`, `unified_extractor.py`) — DONE & VERIFIED (`F1=1.000` on 6 fixtures).
- **[P0] All-Template Section Binding (`internships`, `volunteerExperience`, canonical `customSections`)** (`DynamicResumeCanvas.jsx`) — DONE & VERIFIED (`13/13` sections).
- **[P0] PDF/DOCX Export Synchronization & 14-Section Parity** (`export.py`, `docxService.js`, `pdfService.js`) — DONE & VERIFIED (`60/60` pairs, `0` errors).
- **[P1] Optimized 50-Step Undo/Redo Stack (`structuredClone`, dedup, `450ms` coalescing, `Ctrl+Z`/`Ctrl+Y`)** (`page.tsx`) — DONE & TYPE-CHECKED (`tsc --noEmit` exit `0`).
- **[P1] 10 MB Upload Safety Guard & Chunk Coverage Tracking (`max_chunks=8`)** (`unified_extractor.py`) — DONE & VERIFIED.

## Remaining Backlog (P2 / P3)
- **[P1] Production VPS OCR Install:** Install `tesseract-ocr tesseract-ocr-eng` on Ubuntu/Hostinger VPS.
- **[P2] Dedicated AI Cover Letter Generator:** Reuse canonical v2.0.0 profile to close gap vs. Enhancv, Rezi, Teal, Kickresume.
- **[P2] Interactive Visual Regression:** Capture authenticated Chromium screenshots across representative templates + verify DOCX visually inside Microsoft Word.
- **[P3] Category-Level ATS Score Breakdown Tooltips & Delta Unit Tests.**
