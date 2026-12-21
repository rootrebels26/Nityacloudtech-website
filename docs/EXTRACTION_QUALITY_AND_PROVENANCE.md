# Extraction Quality & Provenance

**Date:** 2026-12-21 · Components: `backend/app/services/resume/schema.py`, `document_ir.py`, `knowledge_graph.py`, `extraction_quality.py`, `vision_extractor.py`, `resume_studio/extraction_validator.py`, `extraction_reconciliation.py`.

## Evidence model (verified)

Every canonical profile carries:

1. **`field_provenance`** (Stage D upgrade): per-field envelope with
   `value`, `original_value`, `source_text`, `source_page`, `bbox`, `extraction_method` (`native`/`ocr`/`hybrid`/...), `confidence`, `status` (`extracted`/`normalized`/`missing`/`uncertain`).
   - Grounded values (found in raw text) → `extracted`, higher confidence.
   - Normalized values → `normalized`, source_page only when grounded.
   - Missing values stay `missing` with null/empty — **never invented**.
   - Confidence is calibrated by document extraction signal: OCR method and low `doc_confidence` apply penalties (`build_field_provenance(extraction_method=..., doc_confidence=...)`).
2. **`field_evidence`** (studio): per-item evidence entries with `requiresReview` flags for low-confidence extractions.
3. **`source_blocks`** (extractor meta): block-level `block_id`, `page`, `bbox`, `text` — the spatial provenance chain feeding DocumentIR.
4. **`page_provenance`**: per-page method/confidence/char_count/status.
5. **`[[page N]]` markers** in raw text: page attribution for multi-page resumes.

## DocumentIR (Stage D upgrade — now load-bearing)

`build_document_ir` produces DocumentIR → PageIR → RegionIR → SectionIR → BlockIR → SpanIR with:

- **Regions classified from geometry + layout metadata**: `header_band`, `sidebar`, `main_column`, `footer_band` (was: single opaque `body` region).
- **Typed sections from the shared `SectionSegmenter`** (was: one `document` blob) — the IR now carries the same section vocabulary as the parser.
- **`TableIR` populated** from pipe-delimited DOCX table rows (was: always empty).
- **SpanIR carries extraction method + confidence** per block.

## Knowledge graph (Stage D upgrade)

- Typed nodes: Person, Contact, Employer, Position, EmploymentPeriod, Location, Responsibility, Project, Skill, Education, Institution, Certification, Achievement.
- Typed edges with **`relation_kind`**: `extracted` (direct field evidence) vs `inferred` (derived, e.g. DURING_PERIOD from separate date fields). Stable SHA-1 IDs, MySQL-JSON-compatible (no Neo4j — per mission constraint).
- **`contradictions`**: deterministic detection of END_BEFORE_START (end year < start year) and OVERLAPPING_EMPLOYMENT (same employer, intersecting bounded periods).

## Quality evaluation

`evaluate_extraction_quality(profile, raw_text, graph_contradictions)` → `VERIFIED` / `NEEDS_REVIEW` / `UNRESOLVED` with coded issues:

| Code | Severity | Trigger |
|---|---|---|
| MISSING_NAME | critical | No candidate name |
| MISSING_CONTACT | high | No email AND no phone |
| DUPLICATE_PROJECTS | medium | Duplicate normalized project names |
| UNGROUNDED_EMPLOYER | critical | Employer not found in raw text (hallucination guard) |
| INCOMPLETE_EXPERIENCE | medium | Experience entry missing title/company/dates |
| VISION_CONFLICTS | low | Native-vs-vision disagreements preserved |
| **GRAPH_CONTRADICTIONS** (new) | high/medium | Date-order/overlap contradictions from KG |

## Hallucination prevention (verified invariants)

- LLM merges are grounding-checked: names/skills/projects/techs must appear in raw text (`_enrich_profile_with_llm`, `verify_section_grounding`).
- Vision merge never overwrites reliable native values; conflicts recorded (`kept_native`).
- Provider failure → deterministic fallback (`LocalHeuristicProvider`, `local_fallback=True`), never fabricated data.
- Benchmark invariant: **0 hallucinations** across all runs (prompt-injection fixtures included).

## Uncertainty handling

- `FieldStatus` includes `uncertain` for ambiguous fields (marked for review, not false certainty).
- `requiresReview` evidence flags surface low-confidence items to the frontend.
- Missing fields return `null`/empty collections — the schema never invents values.

## Test verification

```powershell
cd backend
.\venv\Scripts\python.exe -m pytest tests/test_document_intelligence.py tests/test_universal_extraction_upgrades.py tests/test_evidence_retriever.py -q
```
86/86 pass (full suite as of Stage D+E).