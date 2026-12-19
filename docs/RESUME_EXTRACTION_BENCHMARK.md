# Nitya CloudTech — Resume Extraction Benchmark Report

**Date:** 2026-12-19  
**Shared Engine:** `backend/app/services/resume/unified_extractor.py` (consumed by both AI Resume Builder and AI Interview Coach)

---

## 1. Benchmark Coverage
- **58 synthetic resumes** in `backend/tests/test_resume_extraction_50plus_benchmark.py` + **9 multi-layout/3-page/negative cases** in `backend/tests/test_ai_resume_extraction_suite.py` + **existing import/studio tests** (`test_resume_import.py`, `test_resume_studio.py`).
- **File types tested**: Native PDF, Multi-page PDF (2-page & 3-page), Rotated 90° PDF, DOCX (paragraphs, tables, nested tables, headers/footers, bulleted/numbered lists), Blank/scanned PDF, Empty/Corrupt PDF & DOCX, Disguised `.exe`/shell-script `.pdf`.
- **Layouts tested**: Single-column (24 variations), Two-column left & right sidebars (12 variations), Three-column landscape (6 variations), Multi-page 2-page/3-page (6+1 variations), DOCX tables & nested tables (8 variations).
- **Fonts & typography tested**: Helvetica, Helvetica-Bold, Times-Roman, Courier, ligatures (`ﬁ`, `ﬂ`), unicode bullets, A4 / Letter / Legal sizes.

---

## 2. Measured Metrics
| Metric | Result | Status |
| :--- | :--- | :--- |
| **Synthetic Benchmark Cases Passed** | **58 / 58** | **PASS** |
| **Project Extraction Recall** | **100.0%** (138 / 138 expected projects) | **PASS** |
| **Email Extraction Accuracy** | **100.0%** (58 / 58) | **PASS** |
| **Hallucination Rate (invented phone/CGPA/prompt injection)** | **0 / 58 (0.0%)** | **PASS** |
| **3-Page Cross-Page Continuation Test** | All 3 pages & 3 projects extracted (`2.76s`) | **PASS** |
| **Negative / Corrupt / Mismatched Files** | Rejected cleanly (`failed` / `unsupported`) | **PASS** |
| **Tesseract OCR Transcription** | `ocr_unavailable` warning verified; binary not installed on local Windows host | **BLOCKED (Local OS Binary)** |

---

## 3. Known Limitations
- **Tesseract OCR binary** is not installed on the local Windows host (`winget install UB-Mannheim.TesseractOCR` / `apt-get install tesseract-ocr` required for image-only scanned PDFs).
- **Custom embedded TTF font subsetting** beyond PDF Base-14 fonts and ligatures was not tested with third-party Canva/LaTeX binary fixtures.
