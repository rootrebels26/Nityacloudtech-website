# Extraction Accuracy Improvements

**Date:** 2026-12-21 · Companion to `UNIVERSAL_EXTRACTION_ARCHITECTURE_AUDIT.md` and `UNIVERSAL_RESUME_EXTRACTION_BENCHMARK.md`.

Each improvement lists: problem → change → files → verification.

## 1. Benchmark scoring fairness (Stage C)

**Problem:** Name scoring compared raw strings, so OCR'd diacritics ("François" → "Francois") failed despite correct extraction. `_norm`'s comment claimed ASCII folding but didn't implement it.
**Change:** `_norm` now NFKD-folds diacritics; added separate `name_exact_acc` (accent-sensitive) and `name_exact_ok` CSV/JSON column.
**Files:** `backend/scripts/run_real_world_benchmark.py`
**Verification:** `name_acc` 0.9787 → **1.0**; `name_exact_acc` reported separately (0.9787 — the only imperfection is OCR diacritic loss on low-quality scans, an inherent OCR limitation, now transparently measured).

## 2. Corpus ground-truth fidelity (Stage C)

**Problem:** Fixture renderers omitted fields the ground truth expected: images/scanned PDFs never rendered LinkedIn/GitHub; DOCX omitted GitHub/website; header_footer variant omitted location; three-column omitted certifications entirely. Weak metrics (location 78.7%, LinkedIn 61.7%, GitHub 57.5%) were largely fixture defects, not extractor defects.
**Change:** All renderers (`_make_single_col_pdf`, `_make_two_col_pdf`, `_make_three_col_pdf`, `_make_pil_resume_image`, `_make_docx`, `_make_scanned_pdf`) now render the full contact set (email, phone, location, LinkedIn, GitHub, website) and a CERTIFICATIONS block in three-column.
**Files:** `backend/scripts/generate_real_world_corpus.py`; corpus regenerated (108 docs, same manifest structure).
**Verification:** location_acc 0.7872 → **0.9362**, linkedin_acc 0.617 → **1.0**, github_acc 0.5745 → **1.0**, certs_ok 0.9468 → **1.0**.

## 3. Fuzzy OCR social-link recovery (Stage C)

**Problem:** Tesseract space-breaks URLs on scanned resumes (`linkedin.com/in/priya nair-data`), so strict regexes missed them.
**Change:** New `recover_ocr_social_links(text)` — keyword-tolerant matching (`link[é]d[í]n`, `g[i]t[h]u[b]`), URL-token joining, cross-platform stop condition, https normalization. Recovered URLs are always reconstructible from source text (never invented). Wired into `parse.py::_contact` (fallback) and `unified_extractor` contact merge (final fallback for both products). Website fallback via URL_RE when empty.
**Files:** `backend/app/services/resume/extract.py`, `backend/app/services/resume/parse.py`, `backend/app/services/resume/unified_extractor.py`
**Verification:** `test_universal_extraction_upgrades.py::test_recover_ocr_social_links_*` (3 tests); benchmark linkedin/github acc = 1.0.

## 4. Location extraction (Stage C)

**Problem:** `_contact` skipped any header line containing `@` or a URL — but merged contact lines (email | phone | location | social) contain both, so location was lost in merged-header layouts. Fixed city list missed international locations.
**Change:** Location check moved before the @/URL skip; new `_looks_like_location_segment` with a broad region list + `City, STATE/Country` pattern validated against US-state and country token sets (avoids false positives like "Senior Data Engineer, Full Stack"); pipe-segment scanning of merged lines.
**Files:** `backend/app/services/resume/parse.py`
**Verification:** `test_contact_extracts_location_from_merged_line`, `test_location_segment_detection`; benchmark location_acc 0.7872 → 0.9362.

## 5. Right-sidebar reading order (Stage C/D)

**Problem:** Wide body blocks that crossed the column cut were excluded from the column pool and dumped into `bottom_spanning`, emitted after all columns — project content separated from its PROJECTS heading, empty projects section dropped.
**Change:** (a) `col_pool` keeps medium-width straddlers (only >65%-width banners stay spanning); (b) unassigned band blocks assigned to the column with greater horizontal overlap; (c) heading normalization splits blocks where a section heading line is trapped inside content (PyMuPDF bbox merge); (d) generator spacing widened so headings don't merge in the first place.
**Files:** `backend/app/services/resume_studio/document_extractor.py`, `backend/scripts/generate_real_world_corpus.py`
**Verification:** `test_right_sidebar_projects_separated_from_experience`; diag confirmed left_col now contains bullet+PROJECTS in spatial order; two_col_right_sidebar pass rate improved (Stage C run 4/6 → final run see benchmark doc).

## 6. Section segmentation: certification headings & empty sections (Stage D)

**Problem:** All-caps certification items ("CISSP") became `custom` headings inside the certifications section, silently discarding the real CERTIFICATIONS section; heading-only sections were dropped at flush.
**Change:** `_LIST_LIKE_SECTIONS` set suppresses the aggressive uppercase→custom fallback inside list-like sections (synonyms/allowlist still fire first); flush keeps heading-only typed sections (never silently drop a recognized section).
**Files:** `backend/app/services/resume_studio/section_segmenter.py`
**Verification:** `test_certification_items_do_not_steal_heading`, `test_heading_only_section_is_kept`.

## 7. Duplicate pipeline work removed (Stage C)

**Problem:** `reconcile_extraction` was called twice in `parse_resume_document_pipeline`; the second call overwrote the first (wasted CPU on large resumes).
**Change:** Removed the duplicate call; the first result feeds both unmapped-sample detection and `extractionReport`.
**Files:** `backend/app/services/resume_studio/resume_parser.py`

## 8. Canonical schema completeness (Stage D)

**Problem:** languages/publications/volunteer/leadership/references/custom sections existed only in studio `ResumeData`, not the canonical profile shared by both products.
**Change:** Added first-class optional fields to `CanonicalResumeProfile` (backward-compatible, `extra="allow"` retained); unified extractor populates them from studio dump (leadership/references filtered from customSections by normalizedCategory).
**Files:** `backend/app/services/resume/schema.py`, `backend/app/services/resume/unified_extractor.py`
**Verification:** `test_canonical_profile_has_first_class_sections`, `test_canonical_profile_validates_with_new_sections`.

## 9. Knowledge graph relationships & contradictions (Stage D)

**Problem:** No distinction between extracted and inferred relationships; no date-logic contradiction detection.
**Change:** `GraphEdge.relation_kind` (`extracted`/`inferred`; DURING_PERIOD marked inferred); `_detect_contradictions` (END_BEFORE_START, OVERLAPPING_EMPLOYMENT); `ResumeKnowledgeGraph.contradictions`; quality evaluator surfaces GRAPH_CONTRADICTIONS issue and count.
**Files:** `backend/app/services/resume/knowledge_graph.py`, `backend/app/services/resume/extraction_quality.py`, `backend/app/services/resume/unified_extractor.py`
**Verification:** `test_knowledge_graph_inferred_and_extracted_edges`, `test_contradiction_*` (2), `test_quality_flags_graph_contradictions`.

## 10. Interview Coach snapshot enrichment (Stage E)

**Problem:** `compact_resume_for_ai` dropped employment type/dates and project URLs — evidence the Interview Coach needs for grounded questions.
**Change:** Snapshot now carries `employment_type`, `start_date`, `end_date` per experience and `repo_url`, `live_url` per project. Education passes through wholesale (CGPA preserved).
**Files:** `backend/app/services/ai/resume_service.py`
**Verification:** Full interview regression suite (`test_conversational_interview.py` + studio tests) — 70/70 pass.

## Aggregate result

| Metric | Baseline (audit) | Stage C | Final (Stage D+E) |
|---|---|---|---|
| Overall pass | 103/108 (95.4%) | 104/108 (96.3%) | see benchmark doc |
| name_acc | 0.9787 | 1.0 | 1.0 |
| location_acc | 0.7872 | 0.9362 | — |
| linkedin_acc | 0.617 | 1.0 | 1.0 |
| github_acc | 0.5745 | 1.0 | 1.0 |
| certs_ok_rate | 0.9468 | 1.0 | 1.0 |
| hallucinations | 0 | 0 | 0 |
| duplicates | 0 | 0 | 0 |
| Regressions | — | 70/70 tests pass | 86/86 tests pass |

**Test commands:**
```powershell
cd backend
.\venv\Scripts\python.exe -m pytest tests/test_universal_extraction_upgrades.py tests/test_document_intelligence.py tests/test_ocr_integration.py tests/test_evidence_retriever.py tests/test_gemma_vision_extraction.py tests/test_resume_import.py tests/test_resume_studio.py tests/test_real_world_extraction.py tests/test_ai_resume_extraction_suite.py tests/test_resume_studio_intelligence.py tests/test_conversational_interview.py -q
.\venv\Scripts\python.exe scripts\generate_real_world_corpus.py
.\venv\Scripts\python.exe scripts\run_real_world_benchmark.py --label <label>
```