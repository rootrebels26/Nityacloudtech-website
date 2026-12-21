# Hybrid RAG Architecture

**Implementation:** [backend/app/services/resume/evidence_retriever.py](../backend/app/services/resume/evidence_retriever.py)  
**Consumer:** [backend/app/services/ai/interview_personalization.py](../backend/app/services/ai/interview_personalization.py)

## Design
1. **Section- & Page-Aware Units (`build_evidence_units`):** Converts validated canonical resumes into semantic units (`summary`, `skills`, `experience`, `projects`, `education`, `certifications`) without blind fixed-size chunking. Employer, title, dates, and bullets stay together.
2. **Zero-Dependency BM25 Retrieval (`retrieve_resume_evidence`):** Pure Python stdlib ranking with `k1=1.5`, `b=0.75`, returning `unit_id`, `section`, `label`, `source_page`, `text`, `score`, and `matched_terms`.
3. **Optional Dense Vector Layer (Deferred):** No Chroma / OpenAI / `sentence_transformers` installed. On the 9-job Aditya Chandak benchmark, BM25 improved cross-section recall from **33.3% (2/6)** to **100.0% (6/6)** in **`0.660 ms`** avg at **\$0 cost**.

## Future Upgrade Path
If multi-resume or synonym-heavy retrieval gaps emerge, add a domain synonym map first, then consider lightweight reciprocal rank fusion (RRF) with an optional vector index behind a feature flag.
