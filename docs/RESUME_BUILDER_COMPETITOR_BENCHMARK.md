# AI Resume Builder — Competitor Feature Benchmark

**Date:** 2026-12-20  
**Competitors:** Enhancv, Rezi, Teal, Kickresume  
**Note:** Competitor capabilities marked `VERIFIED FROM OFFICIAL SOURCE` reflect publicly documented official pages retrieved during this audit. No proprietary code, templates, or branding are copied.

---

| Capability | Nitya CloudTech (Actual Repo) | Enhancv | Rezi | Teal | Kickresume |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Guided Builder & Editor** | **YES** (`DynamicResumeCanvas.jsx` + `ResumeSectionEditor.tsx`) | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE |
| **Import Existing Resume (PDF/DOCX)** | **YES** (unified v2.0.0: PDF, DOCX, TXT, RTF, PNG/JPG/WEBP) | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE |
| **Real OCR (Scanned PDF/Image)** | **YES** (Tesseract `5.4.0`, OSD auto-rotate, page-level provenance) | NOT VERIFIED | NOT VERIFIED | NOT VERIFIED | NOT VERIFIED |
| **Template Library** | **130** unique in `templatesList.js` + **3** BE export styles | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE (ATS-focused) | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE (40+ templates) |
| **ATS Checker / Score** | **YES** (heuristic ATS scoring; never guarantees ATS pass) | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE (Rezi Score) | VERIFIED FROM OFFICIAL SOURCE (out of 100%) | VERIFIED FROM OFFICIAL SOURCE |
| **AI Summary / Bullet Improvement** | **YES** (`google/gemma-4-26b-a4b-it`, grounded) | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE (GPT-4.1) |
| **Job Description Tailoring** | **YES** (JD matching & keyword gaps) | VERIFIED FROM OFFICIAL SOURCE (One-Click Tailor) | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE |
| **Dedicated Cover Letter Builder** | **NOT VERIFIED / GAP** | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE (Pro/Lifetime) | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE |
| **Job Application Tracker / CRM** | **NOT APPLICABLE** (not a tracker product) | NOT VERIFIED | NOT VERIFIED | VERIFIED FROM OFFICIAL SOURCE (core feature) | NOT VERIFIED |
| **PDF Export** | **YES** (1:1 A4/Letter + searchable ATS layer + links) | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE | VERIFIED FROM OFFICIAL SOURCE |
| **Editable DOCX Export** | **YES** (A4/Letter, `keepNext`, native borders) | NOT VERIFIED | NOT VERIFIED | NOT VERIFIED | NOT VERIFIED |
| **Integrated AI Interview Coach** | **YES** (shares canonical v2.0.0 profile!) | NOT APPLICABLE | NOT APPLICABLE | NOT APPLICABLE | NOT APPLICABLE |
| **Indicative Paid Pricing** | Dynamic admin-editable plans in Nitya CloudTech | ~$39/mo (monthly); discounts on multi-month — `NOT VERIFIED` exact current promo | ~$29/mo, ~$19/mo quarterly, ~$149 lifetime (VERIFIED FROM OFFICIAL SOURCE) | ~$13/wk, ~$29/mo, ~$79 quarterly — `NOT VERIFIED` exact current promo | ~$8/mo annual to ~$24/mo monthly (VERIFIED FROM OFFICIAL SOURCE) |

---

## Key Strategic Takeaways
1. **Unique Differentiator:** Shared canonical v2.0.0 resume extraction + real page-level Tesseract OCR + deep project extraction feeding **both** AI Resume Builder and AI Interview Coach.
2. **Highest-Value Future Additions:**
   - Dedicated **AI Cover Letter Generator** reusing the same canonical v2.0.0 profile (present in all 4 competitors).
   - Optional **Undo/Redo history stack** inside the editor for safer multi-step editing.
   - Install `tesseract-ocr tesseract-ocr-eng` on the Ubuntu/Hostinger production VPS so scanned-PDF OCR runs identically in production.
