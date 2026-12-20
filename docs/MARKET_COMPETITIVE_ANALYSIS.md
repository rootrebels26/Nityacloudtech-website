# Market Competitive Analysis — Nitya CloudTech AI Resume Builder

**Date:** 2026-12-20  
**Scope:** Feature-level classification of Nitya CloudTech AI Resume Builder vs. Rezi, Teal, Resume.io, Kickresume, Enhancv, Novoresume, Jobscan, Zety, and Canva Resume Builder.  
*(Competitor details are limited to publicly documented categories; unverified competitor specifics are noted honestly.)*

| Feature Area | Nitya CloudTech Classification | Notes |
| :--- | :--- | :--- |
| **Resume creation & section editing** | **Comparable** | Guided start (upload or blank), full editor, section ordering & visibility, custom sections (`{title, content}` and `{sectionTitle, items}`). |
| **Template library & customization** | **Comparable** | `130` unique templates in `templatesList.js` (`13` categories) + font, size, color, spacing, A4/Letter customization. |
| **Resume parsing & extraction** | **Better than competitors (technical depth)** | Unified v2.0.0 engine (`PDF`, `DOCX`, `TXT`, `RTF`, `PNG/JPG/WEBP`), deep deterministic project attributes, layout reconstruction, PDF link recovery, font-size name hint, field provenance. |
| **Scanned PDF / Image OCR** | **Comparable / Better** | Real Tesseract `5.4.0.20240606` with gentle contrast & OSD auto-rotation (`F1=1.000` on 6 fixtures), page-level `native`/`ocr` provenance. |
| **AI content rewriting & summary** | **Comparable** | Grounded `google/gemma-4-26b-a4b-it` generation with anti-hallucination constraints & deterministic offline fallback. |
| **ATS compatibility & heuristic scoring** | **Comparable** | Transparent heuristic ATS scoring (explicitly does not guarantee external employer ATS pass). |
| **Job description matching & keywords** | **Comparable** | JD analysis and skill/keyword gap surfacing. |
| **Undo / Redo editing experience** | **Comparable** | Optimized 50-step stack (`structuredClone`, JSON dedup, `450ms` coalescing, `Ctrl+Z`/`Ctrl+Y`/`Ctrl+Shift+Z`, reactive step counters). |
| **PDF & editable DOCX exports** | **Comparable** | 1:1 A4/Letter PDF (`pdfService.js` + searchable ATS layer + hyperlinks) and native editable DOCX (`docxService.js` + backend `export.py` 14-section parity). |
| **Integrated AI Interview Coach** | **Better than competitors** | Directly reuses the exact same canonical v2.0.0 resume profile (`interviews.py` + `resumes.py`). |
| **Dedicated Cover Letter Builder** | **Missing** | Offered by Enhancv, Rezi, Teal, Kickresume, Resume.io, Zety. |
| **Job Application Tracker / CRM** | **Missing** | Core differentiator of Teal; outside current Nitya CloudTech scope. |
| **Browser/Word visual parity verification** | **Partially implemented** | Automated 60-pair geometry/ink/parity gate passed (`0` errors); live interactive Word/LibreOffice and 130-template Chromium screenshot diffs remain `NOT VERIFIED`. |
