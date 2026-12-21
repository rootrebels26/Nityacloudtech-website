# Universal Extraction Architecture Audit

**Date:** 2026-12-21
**Scope:** Full repository inspection of the resume extraction system powering AI Resume Builder and AI Interview Coach.
**Method:** Direct code reading of every extraction entry point, API router, service, schema, test, fixture, benchmark script, and dependency file. Baseline benchmark re-run on the current code (`benchmark_results_audit_baseline_2026_12.json`).

---

## 1. Verified Current Architecture

### 1.1 Pipeline (as actually implemented)

```
Upload (3 API entry points)
  └─> _detect_universal_kind (magic bytes + extension)      [resume/unified_extractor.py]
       └─> DocumentExtractor.extract_document               [resume_studio/document_extractor.py]
            ├─ PDF: PyMuPDF blocks/words, link annotations, hidden-text filtering,
            │       2/3-column gutter detection, sidebar detection, OCR fallback (Tesseract)
            ├─ DOCX: python-docx XML walk (paragraphs, tables, layout tables, text boxes,
            │       headers/footers, hyperlinks)
            ├─ DOC/TXT/RTF/images: dedicated extractors
            └─> page_provenance + source_blocks (bbox) + links + layout + language
       └─> parse_resume_document_pipeline                   [resume_studio/resume_parser.py]
            ├─ SectionSegmenter.segment (deterministic synonym + regex classifier)
            ├─ Per-section: parse_section_deterministic (section_heuristic.py)
            │     └─ targeted AI (ai_service.parse_section) only when deterministic result is weak
            ├─ ExtractionValidator.verify_section_grounding (substring grounding check)
            │     └─ 1 AI repair retry on grounding failure
            ├─ LocalHeuristicProvider safety-net merge (field-by-field fill of empties)
            ├─ Whole-document AI fallback when core sections missing
            ├─ reconcile_extraction (block-level semantic coverage)
            └─ ExtractionValidator.validate (weighted confidence + warnings)
       └─> simple_parse_resume (resume/parse.py) run in PARALLEL  [second parser]
       └─> _merge_projects (merge studio + simple projects, dedupe by normalized title)
       └─> _enrich_profile_with_llm (chunked Gemma enrichment, grounded merge)
       └─> enhance_with_gemma_vision (opt-in ENABLE_GEMMA_VISION, uncertain pages only)
       └─> CanonicalResumeProfile.model_validate (resume/schema.py v2.0.0)
            + build_field_provenance
            + build_document_ir (resume/document_ir.py)
            + build_resume_knowledge_graph (resume/knowledge_graph.py)
            + evaluate_extraction_quality (resume/extraction_quality.py)
       └─> ai_cache (SHA-256 of content, TTL 30 min)
```

Both products consume the same engine:
- **Resume Builder:** `POST /api/v1/resumes/import` and `POST /api/v1/resumes/studio/parse` → `extract_unified_resume(_async)`.
- **Interview Coach:** `POST /api/v1/interviews/analyse-resume` → same `extract_unified_resume(_async)`; snapshot via `resume_service.compact_resume_for_ai`; evidence via `evidence_retriever.retrieve_resume_evidence` (BM25) injected into interview prompts.

### 1.2 Component inventory (verified)

| Component | File | Lines | Role |
|---|---|---|---|
| Unified orchestrator | `backend/app/services/resume/unified_extractor.py` | 780 | Ingestion, routing, merge, cache, IR/KG/quality wiring |
| Simple extractor | `backend/app/services/resume/extract.py` | 256 | PDF/DOCX text + 2-column reorder + OCR fallback |
| Simple parser | `backend/app/services/resume/parse.py` | 643 | Heuristic section parse + `parse_resume_smart` (LLM) + local ATS |
| OCR service | `backend/app/services/resume/ocr.py` | 440 | PyMuPDF render + Tesseract, timeouts, caps, OSD auto-rotate |
| Canonical schema | `backend/app/services/resume/schema.py` | 191 | `CanonicalResumeProfile` v2.0.0 + `FieldProvenance` |
| Document IR | `backend/app/services/resume/document_ir.py` | 209 | DocumentIR/PageIR/RegionIR/SectionIR/BlockIR/SpanIR |
| Knowledge graph | `backend/app/services/resume/knowledge_graph.py` | 168 | Typed nodes/edges, SHA-1 stable IDs, no external DB |
| Quality layer | `backend/app/services/resume/extraction_quality.py` | 95 | VERIFIED / NEEDS_REVIEW / UNRESOLVED |
| Vision layer | `backend/app/services/resume/vision_extractor.py` | 307 | Opt-in selective Gemma Vision on uncertain pages |
| Evidence retriever | `backend/app/services/resume/evidence_retriever.py` | 154 | BM25 section/page-aware retrieval for Interview Coach |
| Export | `backend/app/services/resume/export.py` | 584 | DOCX + PDF from canonical data, 3 template token sets |
| Studio extractor | `backend/app/services/resume_studio/document_extractor.py` | 1421 | Multi-format text acquisition, layout detection, OCR routing |
| Studio pipeline | `backend/app/services/resume_studio/resume_parser.py` | 1356 | 5-stage section-scoped extraction + assembly |
| Studio schema | `backend/app/services/resume_studio/resume_schema.py` | 147 | `ResumeData` v1.1.0 (16 section types) |
| Section segmenter | `backend/app/services/resume_studio/section_segmenter.py` | 303 | Deterministic heading→section mapping (16 types + custom) |
| Section classifier | `backend/app/services/resume_studio/section_classifier.py` | 203 | Regex/compact-map semantic classification + custom fallback |
| Section heuristic | `backend/app/services/resume_studio/section_heuristic.py` | 1037 | Per-section deterministic parsers (header/exp/edu/skills/projects/internships/leadership/references) |
| Local heuristic | `backend/app/services/resume_studio/local_heuristic.py` | 1238 | Whole-document deterministic provider (BaseAIProvider) |
| Doc extraction | `backend/app/services/resume_studio/document_extraction.py` | 902 | Whole-document AI prompt build + payload coercion/merge |
| Validator | `backend/app/services/resume_studio/extraction_validator.py` | 276 | Grounding check + weighted confidence |
| Reconciliation | `backend/app/services/resume_studio/extraction_reconciliation.py` | 128 | Mapped vs unmapped block coverage |
| AI service | `backend/app/services/resume_studio/ai_service.py` | 307 | Section-scoped AI parsing (provider-abstracted) |
| Security | `backend/app/services/resume_studio/security.py` | 66 | Upload validation (ext/MIME/magic bytes/size/exec signatures) |
| Text utils | `backend/app/services/resume_studio/text_utils.py` | 271 | Regexes, KNOWN_SKILLS, sanitizers |
| Section prompts | `backend/app/services/resume_studio/section_prompts.py` | 281 | Prompt templates + injection/sensitive-line scrubbing |
| ATS service | `backend/app/services/resume_studio/ats_service.py` | 471 | Studio ATS analysis |
| Intelligence | `backend/app/services/resume_studio/intelligence_service.py` | 300 | Page-fit, role suggestions, grounded summary |

### 1.3 Baseline performance (re-measured 2026-12-21, current code)

`scripts/run_real_world_benchmark.py --label audit_baseline_2026_12` on the 108-document corpus:

- **Overall pass: 103/108 (95.4%)** — identical to historical Phase 4/5/6 reports.
- Schema validity: 100%. Hallucinations: 0. Duplicate projects: 0.
- name_acc 0.9787 · email_acc 1.0 · phone_acc 1.0 · **location_acc 0.7872** · **linkedin_acc 0.617** · **github_acc 0.5745** · skills_recall 1.0 · experience_recall 0.9787 · project_recall 0.9681 · education_recall 0.9787 · certs_ok 0.9468.
- Latency: avg 477.7 ms, p95 2628 ms, max 4970 ms (Tesseract 5.4.0 present on this machine).
- Weakest categories: `webp` 1/2, `scanned_1p_lowq` 1/2, `scanned_1p_rot270` 1/2, `two_col_right_sidebar` 4/6, `image_clean` 6/7, `pdf_scanned` 8/10.
- Recurring failure signatures: `location_mismatch` (location empty), `linkedin_missing` / `github_missing` (social URLs empty), `name_mismatch` on diacritics from low-quality scans ("François Lefèvre" → "Francois Lefévre"), `missing_certs` in three-column layout.

---

## 2. Strengths (keep)

1. **Genuine shared engine.** Both products call `extract_unified_resume`; no separate parsing pipelines per product. Verified in `resumes.py`, `resume_studio.py`, `interviews.py`.
2. **Evidence-grounded design.** Grounding check (`ExtractionValidator.verify_section_grounding`), grounded LLM merge in `_enrich_profile_with_llm` (rejects ungrounded names/skills/projects/techs), vision merge never overwrites native values (conflicts recorded), quality layer flags ungrounded employers as `critical`.
3. **Honest failure states.** `ocr_unavailable`, `ocr_failed`, `partial`, `unsupported`, password-protected rejection, empty-file rejection — never fabricates text when Tesseract is missing.
4. **Cost control.** Deterministic-first parsing; AI invoked only for weak sections (`_needs_targeted_ai`); chunked LLM enrichment with coverage accounting (`_chunk_coverage`); SHA-256 content cache; vision opt-in and page-capped (`MAX_VISION_PAGES=2`).
5. **Real layout handling.** Gutter-based dynamic 2-column detection (any split ratio), 3-column detection, sidebar-first ordering, label-sidebar folding, hidden-text (white-on-white / <2pt / off-page) filtering, hyperlink annotation recovery, mojibake/ligature/cid cleanup.
6. **Resource safety.** 10 MB cap, 25 MP decompression-bomb guard, page caps (50 PDF / 20 OCR / 8 OCR-budget), per-page OCR timeout (15 s), bounded concurrency semaphore (default 2), temp-file cleanup in `finally`.
7. **Benchmark discipline.** 108-doc corpus with manifest ground truth, negative cases (empty/corrupt/locked/exe/unsupported), prompt-injection case, load-test script for 4 GB VPS target.

---

## 3. Weaknesses, Duplication, and Bottlenecks

### 3.1 Duplicated parsing logic (the main architectural smell)

Three parallel extraction implementations run per upload:

1. `resume_studio` pipeline (`parse_resume_document_pipeline`) — section-scoped, AI-aware.
2. `resume/parse.py::parse_resume` — simple heuristic parser, run in parallel via `asyncio.gather`.
3. `resume_studio/local_heuristic.py::LocalHeuristicProvider` — a third whole-document heuristic provider, invoked inside the studio pipeline as a "safety net" merge.

Plus `resume_studio/document_extraction.py` (whole-document AI) as a fourth fallback path. The merge logic between 1–3 lives in `unified_extractor._merge_projects` and the field-by-field fills in `parse_resume_document_pipeline` stages 5b/5c. This is workable but:
- **Duplicated section vocabulary:** `resume/extract.py::SECTION_ALIASES` (7 sections), `section_segmenter.SECTION_SYNONYMS` (16 sections), `section_classifier.SECTION_PATTERNS` (12 patterns + compact map), `parse.py` blocks. Four sources of truth for section names → drift risk (e.g. `parse.py` maps "internships" into `experience`; the segmenter keeps it separate).
- **Duplicated contact extraction:** regexes exist in `resume/extract.py` (EMAIL_RE/PHONE_RE/LINKEDIN_RE/GITHUB_RE/URL_RE) and `resume_studio/text_utils.py` (EMAIL_REGEX/PHONE_REGEX/LINKEDIN_REGEX/GITHUB_REGEX/URL_REGEX) with slightly different patterns.
- **Duplicated OCR preprocessing:** `resume/ocr.py::preprocess_image_for_ocr` (PIL contrast/upscale) vs `document_extractor._try_local_tesseract_ocr` (OpenCV median/adaptive-threshold) — two inconsistent preprocessing chains.
- **`reconcile_extraction` is called twice** in `parse_resume_document_pipeline` (lines ~1197 and ~1325) — the second call overwrites the first; wasted CPU on large resumes.

### 3.2 Extraction accuracy gaps (measured, not assumed)

| Gap | Evidence | Root cause |
|---|---|---|
| Location extraction 78.7% | `location_mismatch` in header_footer, hyperlink, three_col, mixed layouts | Location regex in `parse.py::_contact` only matches a fixed city/country list; studio `sanitize_and_hydrate_resume` location recovery scans only first 10 lines with a hardcoded keyword list |
| LinkedIn 61.7% / GitHub 57.5% | `linkedin_missing`/`github_missing` across image, scanned, docx layouts | In image/scan resumes the URL text is OCR'd with broken spacing; `LINKEDIN_RE`/`GITHUB_RE` require `linkedin.com/...` patterns that OCR mangles; DOCX hyperlink recovery exists but plain-text DOCX/scan path loses it |
| Diacritic loss on low-quality scans | `name_mismatch: François Lefèvre → Francois Lefévre` | Tesseract `eng` only; no Unicode-aware name normalization or diacritic-tolerant matching in benchmark scoring |
| Right-sidebar 2-col 4/6 | `two_col_right_sidebar` failures | Sidebar-first ordering handles left sidebar better; right-sidebar detection (`right_sidebar_first`) requires `right_w < 0.34 * page_width` and 1.4× width ratio — narrow right sidebars with dense main columns can miss |
| webp 1/2 | one webp fixture fails | webp OCR path relies on PyMuPDF opening the image; failure mode not instrumented |
| Certs missed in 3-col | `missing_certs: got 0 < 2` | Certifications in a narrow column get folded into the wrong section by the segmenter when headings are short |

### 3.3 Schema and provenance weaknesses

- **Two canonical schemas coexist:** `resume_schema.ResumeData` v1.1.0 (studio, camelCase, 16 sections) and `resume/schema.CanonicalResumeProfile` v2.0.0 (snake_case, 8 sections + extras). The unified payload carries both (`profile` + `studio_data`) — consumers must know which to read. `CanonicalResumeProfile` lacks: internships structure, languages, publications, volunteer, leadership, references, interests as first-class fields (they survive only inside `studio_data`/`extra="allow"`).
- **Provenance is shallow:** `build_field_provenance` marks list fields with `"source_text": "N item(s)"` and page 1 — not real evidence. `fieldEvidence` in studio is hardcoded confidence (0.95/0.99/0.9/0.65...) not derived from OCR/section confidence. `FieldProvenance` has no `bbox`, no `extraction_method`, no `original_value` vs `value` distinction.
- **DocumentIR is under-used:** `build_document_ir` flattens `raw_text` lines into a single `SectionIR(section_type="document")` and never populates `RegionIR` variants (sidebar/header/footer bands are computed in `document_extractor` but not carried into the IR). `SpanIR` never carries real span-level bboxes from PyMuPDF. The IR is produced but not consumed by any downstream logic — it is a reporting artifact, not an intermediate representation.
- **Knowledge graph is one-directional:** built from the profile after extraction; no contradiction detection between graph nodes; no `INFERRED` edge kind to distinguish extracted vs inferred relationships (mission requirement §5).

### 3.4 OCR and layout weaknesses

- Single OCR engine (Tesseract `eng`); no language routing despite `detect_language` existing (Devanagari/Bengali/Arabic/CJK detection) — detected language is reported but never passed to Tesseract `lang=`.
- No deskewing beyond OSD rotation retries; no denoising in the main path (only in the dormant `_try_local_tesseract_ocr`).
- `rapidocr_onnxruntime` and OpenCV paths exist in code but **are not in `requirements.txt` and not installed** in the venv — dead code on this deployment.
- OCR page budget (8) can silently truncate long scanned resumes (warning emitted, but extraction still "passes").
- Table structure is lost: PDF tables become plain text blocks; `TableIR` exists in the IR schema but nothing populates it from PDFs (DOCX tables are flattened to `"a | b | c"` strings).

### 3.5 API / integration inconsistencies

- Three upload endpoints with **different validation contracts** (PDF+DOCX only / 9 formats with MIME checks / 9 formats with hardcoded 10 MB, no MIME check). `_detect_universal_kind` is shared but `security.validate_uploaded_file` is only used by studio.
- `/interviews/analyse-resume` does not persist the uploaded file (only the parsed profile) — inconsistent with `/resumes/import` storage behavior; re-extraction requires re-upload.
- Two ATS implementations (`resume_service.ats_analysis` vs `ats_service.analyze_ats_compatibility`) plus `local_ats_score` — three overlapping ATS paths.
- Interview Coach consumes `compact_resume_for_ai` (skills[:50], experience[:10], projects with tech_stack[:16]) — good, but **CGPA/percentage, employment type, certifications issuer, and project URLs are dropped** from the snapshot, limiting evidence-grounded question generation.

### 3.6 Security / privacy observations (verified)

- Good: magic-byte validation, exec-signature rejection (MZ/ELF/`#!`), size caps, decompression guard (25 MP), temp-file cleanup, no resume text in logs (verified: log statements use counts/type names, not content), owner-scoped downloads with path-traversal guard, prompt-injection scrubbing (`scan_and_strip_untrusted_lines`, injection patterns in reconciliation).
- Gaps: `/interviews/analyse-resume` skips MIME validation; no ZIP-bomb protection for DOCX (python-docx decompresses without entry-count/size checks); no explicit retention/deletion policy for `uploads/resumes/` beyond delete-on-resume-removal; AI provider calls send resume text to external providers (documented behavior, but no per-tenant privacy toggle).

---

## 4. Improvement Opportunities (prioritized)

1. **Unify the section vocabulary** into one canonical alias map consumed by all parsers (fixes drift; single place to add sections).
2. **Fix measured accuracy gaps:** location extraction (geographic + comma-pattern fallback), social-link recovery for OCR'd/mangled URLs (fuzzy URL matching), diacritic-tolerant name scoring, right-sidebar column detection, webp failure instrumentation.
3. **Deepen provenance:** real bboxes from PyMuPDF spans into `SpanIR`; per-field `extraction_method` + `original_value`/`value`; derive confidence from OCR confidence instead of hardcoded constants.
4. **Make DocumentIR load-bearing:** populate regions (header/sidebar/main/footer) from the already-computed layout metadata; feed section blocks from `SectionIR` instead of re-segmenting `raw_text`.
5. **Knowledge graph:** add `INFERRED` edge kind, contradiction detection (e.g. two end-dates for one employer), and consume it in Interview Coach for evidence-grounded follow-ups.
6. **Consolidate upload validation** into one shared validator used by all three endpoints; add DOCX ZIP-bomb guards.
7. **OCR language routing:** pass detected language to Tesseract (`hi`, `bn`, + multilingual pack install guidance); optional PaddleOCR/Surya evaluation (see research doc).
8. **Remove the duplicate `reconcile_extraction` call** and the dormant OpenCV/RapidOCR dead code (or activate with requirements entries).
9. **Snapshot enrichment for Interview Coach:** keep CGPA, employment type, cert issuers, project URLs in `compact_resume_for_ai`.
10. **Benchmark expansion:** add multilingual (Hindi/Bengali) fixtures, table-based resumes, infographic resumes, contradictory-info resumes, and an unseen test split (see benchmark doc).

---

## 5. Baseline Reproduction Instructions

```powershell
cd backend
.\venv\Scripts\python.exe scripts\run_real_world_benchmark.py --label <label>
# Writes tests/fixtures/real_world_resumes/benchmark_results_<label>.json/.csv
.\venv\Scripts\python.exe -m pytest tests/test_document_intelligence.py tests/test_ocr_integration.py `
  tests/test_evidence_retriever.py tests/test_gemma_vision_extraction.py -q
```

Current recorded baseline: `benchmark_results_audit_baseline_2026_12.json` — 103/108 (95.4%), avg 477.7 ms, p95 2628 ms, 0 hallucinations, 0 duplicates.