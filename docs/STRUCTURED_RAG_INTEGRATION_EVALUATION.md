# Evaluation: `structured-rag-pdf` Selective Integration into Nitya CloudTech

**Date:** 2026-12-21  
**Reference Concept:** `thu-vu92/structured-rag-pdf` (PDF loading → fixed-size text chunking → OpenAI embeddings → Chroma vector store → structured LLM output)  
**Git Status:** Local working tree only — **not committed, pushed, or deployed.**

---

## 1. Architectural Comparison

| Layer | `structured-rag-pdf` Pattern | Nitya CloudTech Existing System | Decision |
|---|---|---|---|
| **PDF / Doc Parsing** | `PyPDFLoader` + fixed-size `RecursiveCharacterTextSplitter(1000, 200)` | Layout-aware PyMuPDF + word-gap 3-col split + `python-docx` + RTF + UTF-16 TXT + Tesseract 5.4 OCR + selective Gemma Vision | **KEEP EXISTING** (fixed-size chunking breaks multi-column reading order and splits employer/date headers) |
| **Embeddings & Vector Store** | `OpenAIEmbeddings` + `Chroma` | None installed (`chromadb`, `langchain`, `openai`, `sentence_transformers`, `faiss`, `rank_bm25` all absent) | **REJECT** (adds OpenAI billing, ~400+ MB RAM, and risk on Render 512 MB tier) |
| **Structured Output** | `PydanticOutputParser` over LLM | `CanonicalResumeProfile` (`v2.0.0`) + `build_field_provenance()` + deterministic parsers (`103/108 = 95.4%`) | **KEEP EXISTING** (faster, deterministic, `0` hallucinations) |
| **Targeted Retrieval** | Vector similarity `top_k` | Truncated `resume_context_block(limit=1100)` capped at `experience[:3]`, `projects[:4]`, `skills[:16]` (dropped education & jobs #4–#9!) | **ADAPT SELECTIVELY** via pure-Python BM25 section/page-aware retriever (`evidence_retriever.py`) |

---

## 2. Product-by-Product Decision

### A. AI Resume Builder — **Do NOT add RAG / Embeddings / Chroma**
- On the 108-document benchmark (`benchmark_results_phase4.json`):
  - **Existing deterministic + OCR + schema engine (`A/B`):** **103 / 108 (95.4%)**, `real_public = 8 / 8 (100%)`, `education_recall = 97.9%`, `experience_recall = 97.9%`, `skills_recall = 100.0%`, `project_recall = 96.8%`, `hallucinations = 0`, `duplicates = 0`, avg latency **`528.2 ms`**.
  - **Selective Gemma Vision (`C`, opt-in):** Already integrated via `vision_extractor.py` for uncertain pages only (`<= 2` pages, SHA-256 cached).
- **Verdict:** Fixed-size RAG chunking + embeddings would *hurt* Resume Builder (higher latency, extra cost, lower determinism, and risk of splitting employer/bullet boundaries).

### B. AI Interview Coach — **Selective Zero-Dependency BM25 Retrieval IMPLEMENTED**
- **Problem verified:** `interview_personalization.py::resume_context_block()` capped output at `experience[:3]`, `projects[:4]`, `skills[:16]`, silently omitting `education`, `certifications`, and later employers (e.g., jobs #4–#9 on Aditya Chandak's 9-job resume).
- **Solution implemented:**
  - **[evidence_retriever.py](../backend/app/services/resume/evidence_retriever.py):** Pure-Python stdlib BM25 retriever over structured section/page-grounded units (`summary`, `skills`, `experience`, `projects`, `education`, `certifications`) preserving `unit_id`, `section`, `label`, `source_page`, `text`, `score`, `matched_terms`.
  - **[interview_personalization.py](../backend/app/services/ai/interview_personalization.py):** Added optional `focus_query: str | None = None` to `resume_context_block()` so existing callers stay 100% backward-compatible while query-focused turns surface exact late-resume evidence with `[section p.X]` provenance.

---

## 3. Benchmark Results: AI Interview Coach Long-Resume Retrieval

Tested on the 9-job **Aditya Chandak** resume across 6 cross-section questions spanning early, middle, late-resume employers, and education:

| Approach | Recall@1 | Recall@3 | Avg Latency | Max Latency | Token / Embedding Cost | Extra Deps |
|---|---:|---:|---:|---:|---:|---|
| **Baseline** (`experience[:3]` truncation) | 2 / 6 (**33.3%**) | 2 / 6 (**33.3%**) | `< 0.1 ms` | `< 0.1 ms` | \$0 | None |
| **Pure-Python BM25** (`retrieve_resume_evidence`) | **6 / 6 (100.0%)** | **6 / 6 (100.0%)** | **0.660 ms** | **1.390 ms** | **\$0 / 0 tokens** | **None (stdlib)** |
| *Chroma + OpenAI Embeddings (rejected)* | *Not installed* | *Not installed* | *~150–400 ms+* | *Network* | *Per-doc embedding fee* | *Chroma + LangChain + OpenAI* |

Queries verified:
1. `"Unity Catalog governance Fabric"` → `Brillio` (`experience`, R@1)
2. `"DACI matrix Confluence Jira"` → `Harman Connected` (`experience`, R@1)
3. `"Lakehouse ADLS Gen2 Databricks"` → `R System International` (`experience`, R@1)
4. `"MSBI Power BI DWH"` → `Nagarro` (`experience`, R@1)
5. `"SSIS SSRS airline clients"` → `Sterling Talent Solution` (`experience`, R@1 — previously invisible!)
6. `"Bachelor Engineering RGPV Bhopal 2010"` → `RGPV, Bhopal` (`education`, R@1 — previously invisible!)

---

## 4. Files Added / Modified

- **Added:** [backend/app/services/resume/evidence_retriever.py](../backend/app/services/resume/evidence_retriever.py)
- **Updated:** [backend/app/services/ai/interview_personalization.py](../backend/app/services/ai/interview_personalization.py) (backward-compatible `focus_query` parameter)
- **Added:** [backend/tests/test_evidence_retriever.py](../backend/tests/test_evidence_retriever.py)
- **Added:** [docs/STRUCTURED_RAG_INTEGRATION_EVALUATION.md](./STRUCTURED_RAG_INTEGRATION_EVALUATION.md)

---

## 5. Verification & Remaining Limitations

- **BM25 Benchmark:** `Baseline = 2/6 (33.3%)` → **`BM25 = 6/6 (100.0%)`**, avg latency **`0.660 ms`**.
- **Pytest (`test_evidence_retriever`, `test_gemma_vision_extraction`, `test_real_world_extraction`, `test_conversational_interview`):** **25/25 passed** (exit code `0`).
- **Limitations:** BM25 is lexical (synonyms like `"K8s"` vs `"Kubernetes"` are not matched unless expanded). If future benchmarks show synonym recall gaps on very large academic CVs, a lightweight domain synonym map should be added before ever considering dense embeddings.
- **Note:** Search did not locate an exact public repo named `thu-vu92/structured-rag-pdf`, so the evaluation compares against the exact architecture described in the request (`PyPDFLoader` + fixed-size chunking + OpenAI embeddings + Chroma + Pydantic structured output).
