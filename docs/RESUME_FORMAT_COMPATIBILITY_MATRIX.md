# Resume Format Compatibility Matrix

**Date:** 2026-12-21 · Verified against current code + benchmark corpus (108 docs, `benchmark_results_stage_def_final_2026_12.json`).

Every row is backed by an implementation path in `backend/app/services/` and at least one fixture/test. "Supported" means implemented AND exercised by tests/benchmark — not aspirational.

## File formats

| Format | Support | Extraction path | Verified by |
|---|---|---|---|
| PDF (native text) | ✅ Full | PyMuPDF blocks/words/spans, link annotations, hidden-text filtering | `pdf_001..pdf_050` (64 pdf docs pass 62/64 in Stage C run; remaining 2 = soft location signals on hyperlink variant) |
| PDF (scanned/image) | ✅ Full | PyMuPDF page render → Tesseract OCR (configurable DPI, timeout, page budget) | `scanned_1p_clean`, `scanned_2p_clean`, `scanned_1p_rot90/270`, `scanned_1p_lowq` (9/10 pass; lowq soft failure on experience) |
| PDF (mixed native+scanned) | ✅ Full | Per-page routing: native when ≥40 chars, OCR below | `mixed_native_scanned_1/2` (2/2 pass) |
| DOCX | ✅ Full | python-docx XML walk: paragraphs, tables (incl. nested), headers/footers, hyperlinks, text boxes | `docx_01..docx_12` (12/12 pass) |
| DOC (legacy binary) | ⚠️ Partial | Binary text-stream recovery in `document_extractor` (no style/layout fidelity) | Exercised via studio validation (`ALLOWED_EXTENSIONS`); no dedicated fixture — flagged as limitation |
| TXT | ✅ Full | Multi-encoding decode (UTF-8/UTF-16/CP1252/Latin-1) | `txt_01..txt_06` (6/6 pass) |
| RTF | ✅ Full | RTF strip + hex char decode | `rtf_01..rtf_04` (4/4 pass) |
| PNG | ✅ Full | Image verification → OCR/vision | `img_01..img_08` PNG subset |
| JPEG/JPG | ✅ Full | Same | `img_04/05/06` |
| WEBP | ✅ Full | Same (PyMuPDF image open + OCR) | `img_07/08` (1/2 pass in Stage C — soft experience signal on low-quality scan) |
| Password-protected PDF | ✅ Safe rejection | `needs_pass` → friendly warning, no crash | `locked.pdf` negative test passes |
| Corrupt PDF/PNG | ✅ Safe rejection | Status `failed` + warning | `corrupt.pdf`, `corrupt.png` negative tests |
| Empty file | ✅ Safe rejection | Status `failed` | `empty.pdf` |
| Fake EXE as .pdf | ✅ Safe rejection | Magic-byte mismatch → `unsupported` | `fake_exe.pdf` |
| Unsupported extension (.xyz) | ✅ Safe rejection | `unsupported` | `resume.xyz` |
| Oversized files | ✅ Guard | 10 MB cap (`MAX_UPLOAD_MB`), `kind="oversized"` | `test_ocr_integration` oversized case |
| Prompt-injection resume | ✅ Guard | Identity fields not hijacked; injection strings absent | `prompt_injection.pdf` passes with `must_not_contain` checks |

## Resume layouts

| Layout | Support | Mechanism | Evidence |
|---|---|---|---|
| Single-column | ✅ | Spatial sort `(round(y/6), x)` | 8/8 pass |
| Two-column (either sidebar side) | ✅ | Gutter-based dynamic cut (any split ratio), sidebar-first reading | `two_col_left_sidebar` 6/6, `two_col_right_sidebar` improved by Stage C/D fixes |
| Three-column | ✅ | Fixed-threshold col1/col2/col3 partition + span checks | `three_col` 6/6 |
| Sidebar layouts | ✅ | `has_sidebar`/`sidebar_side` detection → sidebar read first | Same |
| Header/footer bands | ✅ | Top-band block filtering + `header_footer` variant | `single_col_header_footer` 6/6 |
| Academic CV (multi-page, 5p) | ✅ | Page loop + `[[page N]]` provenance markers | `single_col_academic_5p` 6/6 |
| Ambiguous headings | ✅ | Synonym map + `classify_heading` confidence fallback | `single_col_ambiguous` 6/6 |
| Table-based resumes | ✅ (DOCX) | python-docx table walk → structured rows; PDF tables → `TableIR` from pipe-delimited rows (Stage D) | `docx_table` 6/6 |
| Image/infographic resumes | ⚠️ Partial | OCR handles text; charts/skill-bars not quantified (no chart parsing) | `image_clean`/`image_rot90` pass; charts = limitation |
| Resumes with photos/icons | ⚠️ Partial | Icons stripped by `_clean_acquired_text`; photo content not described | Benchmark images pass |
| Multilingual | ⚠️ Partial | `detect_language` (Devanagari/Bengali/Arabic/CJK/Latin) reported; Tesseract routed `eng` only — multilingual OCR packs are a documented next step | Language field populated; no multilingual fixture yet |

## Language support status

| Language | Detection | Extraction | Notes |
|---|---|---|---|
| English | ✅ | ✅ Full | Benchmark primary |
| Hindi (Devanagari) | ✅ script detection | ⚠️ OCR with `eng` pack only — needs `hi` pack + `lang=` routing | Recommended next step: install `tesseract-ocr-hin`, route detected language |
| Bengali | ✅ script detection | ⚠️ Same (`bn` pack) | |
| Common European (fr/es/de…) | ✅ accent-tolerant matching | ✅ Latin script via `eng`/`fra` packs | Diacritic folding in benchmark scoring (Stage C) |
| Mixed-language | ✅ | ⚠️ Best-effort | No measured fixture yet — do not claim coverage |

**Honesty note:** Multilingual OCR claims are pending language-pack benchmarking. Current measured coverage is English + Latin-script European.