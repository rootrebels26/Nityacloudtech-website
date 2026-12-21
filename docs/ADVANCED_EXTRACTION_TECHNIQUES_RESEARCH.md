# Advanced Extraction Techniques Research

**Date:** 2026-12-21
**Context:** Evaluation of document-understanding models, OCR engines, information-extraction techniques, and LLM strategies for the universal resume extraction engine. Constraints: Hostinger VPS (limited RAM, CPU-only), Windows dev + Ubuntu VPS prod, offline/privacy-friendly preference, no heavyweight ML dependency without measured justification.

**Honesty note:** Nothing below is adopted into the pipeline until benchmarked on the repo's 108-document corpus. Models marked "not installed / not tested here" are stated as such. Claims about external libraries come from their official docs/repos fetched 2026-12-21 (Docling GitHub, PaddleOCR GitHub) plus established public benchmark literature.

---

## 1. Document understanding models & OCR engines — comparison

| Option | Type | Accuracy (resumes) | Tables/columns | Reading order | Bboxes | Multilingual | CPU RAM (approx) | Latency (CPU) | Dep size | License | Offline | Windows | Ubuntu VPS | API cost | Privacy | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Tesseract 5 (current)** | Classical OCR | Good on clean prints; weak on diacritics/design fonts | None | Line/block order only | Word/line boxes via `image_to_data` | 100+ lang packs (eng installed) | ~50–150 MB | 1–3 s/page | ~40 MB | Apache-2.0 | Yes | Yes | Yes | Free | Full | **KEEP as baseline** |
| **PyMuPDF (current)** | Native PDF text | Excellent for born-digital PDFs | Block-level only | Heuristic (ours) | Span/word/block rects | Text-layer dependent | ~30 MB | <100 ms/page | ~20 MB | AGPL-3.0 (commercial OK if deployed as service; check redistribution) | Yes | Yes | Yes | Free | Full | **KEEP** (native layer) |
| **PaddleOCR 3.x / PP-OCRv6** | Neural OCR | Very good; +4.6% det / +5.1% rec over v5 (their report) | PP-StructureV3: layout + tables | Layout-aware | Yes (incl. table cells) | **50 languages in ONE model** (PP-OCRv6); 100+ via packs | tiny 1.5M / small 7.7M / medium 34.5M params; ~200–500 MB RSS | ~0.1–1 s/page CPU (5.2× faster w/ OpenVINO) | ~100–300 MB + models | Apache-2.0 | Yes | Yes | Yes | Free | Full | **ADOPT as OCR challenger — benchmark vs Tesseract** |
| **PP-StructureV3** | Layout pipeline (on PaddleOCR) | Strong | Excellent (table structure, cells) | Yes | Yes | 109 languages | Medium tier recommended | 1–4 s/page CPU | Larger (multi-model) | Apache-2.0 | Yes | Yes | Yes | Free | Full | **EVALUATE for complex/infographic resumes only** |
| **PaddleOCR-VL-1.8 (0.9B VLM)** | Document VLM | SOTA claims (97.44 OmniDocBench v1.6, their report) | Excellent | Yes | Quad boxes + rectification | 111 languages incl. Devanagari/Bengali | ~1–2 GB RAM (0.9B VLM) | Slower on CPU (seconds/page) | Large (VLM + deps) | Apache-2.0 | Yes | Yes | Tight on 4 GB VPS | Free (self-host) / cheap cloud | Full | **REJECT for default path** (RAM); optional opt-in for hard layouts if VPS upgraded |
| **Docling (IBM)** | Full parser framework | Very good (layout, reading order, tables, VLM options incl. GraniteDocling-258M) | Excellent | Yes | Yes | Depends on OCR backend | Moderate (torch-based options; lighter with ONNX) | Moderate | Large (pulls torch ecosystem) | MIT (code); model licenses vary | Yes | Yes | Yes | Free | Full | **EVALUATE as structured-IR alternative** — heavy dep tree; test RSS before adopting |
| **LayoutLMv3 / LayoutXLM** | Transformer KIE | Strong on form-like docs | Good | Implicit | Yes (token level) | XLM multilingual | ~400 MB+ (HF models) | 0.5–2 s/page CPU | Large (torch/TF) | MIT | Yes | Yes | Tight | Free | Full | **REJECT** — overkill for resumes; fine-tuning burden not justified vs rule+LLM hybrid |
| **Donut** | Encoder-decoder OCR-free | Decent | Good | Yes | Yes | Multilingual variants | ~300–800 MB | Slow CPU | Large | MIT | Yes | Yes | Tight | Free | Full | **REJECT** — superseded by PP-Structure/VLM options with less integration work |
| **Surya OCR** | Neural OCR + layout | Good | Good | Yes | Yes | 90+ languages | Moderate | Moderate | Medium-large (torch) | AGPL-ish (check models) | Yes | Yes | Possible | Free | Full | **EVALUATE (optional)** — promising but AGPL licensing needs legal check for commercial product |
| **Marker** | PDF→Markdown pipeline | Good | Good | Yes | Partial | Good | Heavy (torch) | Slow CPU | Large | AGPL-3.0 (core) | Yes | Yes | Tight | Free | Full | **REJECT for default** — AGPL + heavy deps; good reference for reading-order ideas |
| **Unstructured** | Parsing library | Moderate | Moderate | Basic | Partial | Many formats | Light core, heavy extras | Fast | Modular | Apache-2.0 | Yes | Yes | Yes | Free | Full | **PARTIAL ADOPT (idea)** — we already cover its formats; its `elements` JSON idea maps to our DocumentIR |
| **pdfplumber** | PDF text/tables | Good tables | Table extraction strong | Line-based | Yes (chars/rects) | Text-layer | Light | Fast | Small | MIT | Yes | Yes | Yes | Free | Full | **ADOPT (table module only)** — cheap win for PDF tables; complements PyMuPDF |
| **Cloud doc AI (Azure Document Intelligence, Google Doc AI, AWS Textract)** | Cloud APIs | Excellent | Excellent | Yes | Yes | Broad | None (serverless) | Network-bound | None | Commercial | No (data leaves VPS) | Yes | Yes | ~$1.5–10/1000 pages | **Privacy concern** | **REJECT as default** (privacy + cost); keep as optional provider |
| **Vision-language GPT/Gemini/Gemma (current `ENABLE_GEMMA_VISION`)** | VLM refinement | Good for ambiguous fields | Good | Good | None | Broad | None (API) | 2–10 s/call | None | Commercial | No | Yes | Yes | Per-token | Data sent to provider | **KEEP as selective fallback** (already implemented, opt-in, capped) |

### Recommendations (to be validated by benchmark, not assumed)

1. **KEEP** PyMuPDF native path + Tesseract baseline (already 95.4% on corpus).
2. **BENCHMARK PaddleOCR (PP-OCRv6 small, CPU/OpenVINO)** against Tesseract on: `pdf_scanned` (10 docs), `images` (7), `pdf_mixed` (2). Adopt only if it wins on accuracy or multilingual coverage (Hindi/Bengali) without breaking the 4 GB VPS RAM budget. Measure RSS with `scripts/measure_linux_rss.py` / `tracemalloc`.
3. **BENCHMARK pdfplumber** for PDF table extraction → populate `TableIR` (currently unpopulated for PDFs). Low risk, small dep (MIT).
4. **EVALUATE Docling** only if PaddleOCR underperforms on layout-heavy resumes; its dep tree (torch) must be measured first.
5. **REJECT** LayoutLMv3/Donut/Marker as defaults (fine-tuning burden / licensing / RAM) — document the reasoning so the decision is auditable.
6. **KEEP** the existing opt-in Gemma Vision layer for ambiguous pages; never make it the default path.

---

## 2. Advanced information extraction techniques

| Technique | Current state in repo | Recommended action |
|---|---|---|
| Layout-aware extraction | Implemented (gutter-based 2-col, 3-col, sidebar detection in `document_extractor.py`) | Keep; extend to right-sidebar cases (measured weakness) |
| Semantic section classification | 4 overlapping alias sources (see audit §3.1) | Unify into ONE canonical alias map; add semantic-similarity fallback for unknown headings (already partially in `section_classifier.classify_heading`) |
| Sequence labeling / NER (ML) | Not used | **REJECT** for now — deterministic + LLM hybrid covers resume domain; NER models add training/data burden. Revisit if entity accuracy stalls. |
| Rule-based + ML hybrid | Already the architecture (rules first, AI fallback) | Keep; make the AI-fallback trigger criteria explicit and logged |
| Table reconstruction | DOCX tables flattened; PDF tables not structured | Add pdfplumber/PP-Structure table pass → `TableIR` rows/cells |
| Multi-column reading order | Implemented | Keep; add regression fixtures for right-sidebar |
| Header/footer detection | Partial (top-band block filtering in PDF; DOCX headers extracted as content) | Improve: filter repeated y-band lines across pages (running headers/footers) |
| Cross-page section continuation | Partial (`[[page N]]` markers tracked; sections split by heading only) | Add continuation handling: a section whose last block ends mid-sentence and next page starts with lowercase/bullet continues the same section |
| Date normalization | Partial (date hints, year ranges) | Centralize a `normalize_dates` util (parse "Jan 2022 – Present", "2021-2023", "01/2020") into ISO-ish `YYYY-MM` with original preserved |
| Skill/tech recognition | Static sets (`_LANG_SET` etc.) + KNOWN_SKILLS | Extend with alias normalization (js→JavaScript, ts→TypeScript) preserving original value |
| Education entity extraction | Implemented (degree hint regex, CGPA/GPA regex) | Add: no silent CGPA→percentage conversion (already absent — keep), capture coursework/achievements |
| Project↔experience relationship | Knowledge graph exists but one-directional | Add `INFERRED` edges + contradiction checks (audit §3.3) |
| Evidence-backed extraction | Grounding check + provenance envelope exist | Deepen: real bboxes, `original_value` vs `value`, method-aware confidence |
| Confidence calibration | Hardcoded constants | Derive from OCR confidence + section completeness; calibrate on benchmark (reliability diagram) |
| Uncertainty-aware field recovery | `FieldStatus` literal exists (`uncertain`, `missing`) | Surface in frontend as review flags (Stage E) |

---

## 3. Advanced LLM techniques

| Technique | Current state | Recommended action |
|---|---|---|
| Schema-constrained structured generation | Prompts request JSON; `extract_json` parses | Add JSON Schema validation of LLM output against `CanonicalResumeProfile` subset before merge (pydantic `model_validate` already available) |
| Function/tool-based structured output | Not used | Optional: use provider tool-calling when available (Gemma/OpenAI-compatible); keep JSON-mode fallback |
| Few-shot extraction | Not used | Add 2–3 few-shot examples per section prompt (cheap accuracy win, no hallucination risk since grounded) |
| Field-specific prompts | Implemented (`section_prompts.py` per-section) | Keep |
| Multi-pass extraction | Implemented (section pass → heuristic safety net → whole-doc fallback) | Keep; remove duplicate `reconcile_extraction` call |
| Targeted extraction retries | Implemented (1 repair retry per failing section) | Keep; cap total AI calls per document (cost guard) |
| Evidence-grounded extraction | Implemented (grounding substring check) | Strengthen: fuzzy grounding for OCR'd text (diacritic/space tolerance) |
| Candidate entity reconciliation | Implemented (`_merge_projects`, field fills) | Keep; extend to experience entries (currently projects-only merge) |
| Contradiction detection | Partial (`extraction_quality` flags ungrounded employers) | Add: overlapping employment periods, end<start, duplicate cert names |
| LLM-assisted ambiguous-section correction | Implemented (`_needs_targeted_ai`) | Keep; log AI-vs-deterministic disagreements as `uncertain` status instead of silent overwrite |

**Anti-hallucination invariants (already enforced, keep):**
- LLM output merged only after grounding check; ungrounded values stripped.
- Names/skills/projects/techs from LLM must appear in raw text (verified in `_enrich_profile_with_llm`).
- Missing fields stay `null`/empty — never invented.
- Provider failure → deterministic fallback, never fabricated data (`local_fallback`, `LocalHeuristicProvider`).

---

## 4. Adoption plan (staged, benchmark-gated)

| Stage | Action | Gate |
|---|---|---|
| B1 | Write benchmark harness extension (multilingual + table fixtures) | Corpus covers new claims |
| C1 | pdfplumber table pass → `TableIR` | Tables extracted correctly on docx_table/pdf fixtures |
| C2 | PaddleOCR PP-OCRv6-small trial install + A/B vs Tesseract on scanned/image subset | Win on accuracy OR multilingual; RSS < 500 MB; latency p95 < 5 s/page |
| C3 | Docling trial (only if C2 inconclusive) | RSS measured; MIT-compatible |
| D1 | Unified section alias map + date normalization util | No regression on 108-doc corpus |
| D2 | Deep provenance (bboxes, original_value, method confidence) | `test_document_intelligence` extended |
| E1 | Snapshot enrichment for Interview Coach (CGPA, employment type, cert issuer, project URLs) | Interview tests pass |
| F1 | Full benchmark re-run baseline vs improved | Documented in `UNIVERSAL_RESUME_EXTRACTION_BENCHMARK.md` |

**Rejected for now (with reasons):** LayoutLMv3/LayoutXLM (fine-tuning burden, marginal resume-domain gain), Donut (superseded), Marker (AGPL + heavy), Surya (licensing check pending, medium priority), cloud doc AI as default (privacy/cost), PaddleOCR-VL-1.8 as default (RAM on 4 GB VPS).