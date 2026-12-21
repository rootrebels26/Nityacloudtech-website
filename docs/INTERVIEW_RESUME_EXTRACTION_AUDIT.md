# Interview Resume Extraction Audit

- **Engine:** Shared `unified_extractor.py` (`v2.0.0`) with PyMuPDF + `python-docx` + Tesseract 5.4 + Document IR + Knowledge Graph + Quality Audit + optional Gemma Vision.
- **Format Coverage:** All 9 universal formats (`.pdf`, `.docx`, `.doc`, `.txt`, `.rtf`, `.png`, `.jpg`, `.jpeg`, `.webp`).
- **Latest Verified Benchmark (`benchmark_results_phase6_final.json`):** `103 / 108 (95.4%)`, `real_public = 8 / 8 (100%)`, `negative = 6 / 6 (100%)`, `hallucinations = 0`, `duplicates = 0`.
- **Aditya Chandak Regression Verification:** `9/9` jobs, `7/7` skill categories, `RGPV, Bhopal` education, `0` fake projects, `0` unmapped.
- **Fix Applied:** Exposed `data.get("name")`, `contact`, `headline`, `skills[:80]`, `extraction_status`, `ocr_used`, `page_provenance`, `quality_report`, and `knowledge_graph` in `POST /interviews/analyse-resume`.
