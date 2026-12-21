# Phase 5 — Retrieval Evaluation (AI Interview Coach)

- **Module:** [backend/app/services/resume/evidence_retriever.py](../backend/app/services/resume/evidence_retriever.py)
- **Integration:** Optional `focus_query` parameter on `interview_personalization.py::resume_context_block()`.
- **Verified Benchmark (9-job Aditya Chandak resume, 6 cross-section queries):**
  - Baseline truncated context (`experience[:3]`): **2 / 6 (33.3%)** recall.
  - Pure-Python BM25: **6 / 6 (100.0%) R@1 & R@3**, avg latency **`0.660 ms`** (max `1.390 ms`), **\$0 cost**, zero external deps.
- **Limitation:** Lexical matching only (synonym expansion deferred; dense embeddings/vector DB intentionally not added without demonstrated need).
- **Status:** **Implemented, Tested, Verified.**
