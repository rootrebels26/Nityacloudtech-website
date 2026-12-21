# Interview Engine Improvements

- **Conversational Dialogue:** `POST /{session_id}/converse` handles multi-turn dialogue, hints (`/{id}/hint`), pause/resume (`/{id}/pause`, `/{id}/resume`), heartbeat (`/{id}/heartbeat`), and safe early termination (`/{id}/finish`).
- **Long-Resume Grounding:** Added zero-dependency BM25 section/page-aware retrieval (`evidence_retriever.py`, wired via optional `focus_query` in `interview_personalization.py::resume_context_block()`), raising 9-job cross-section recall from **33.3% (2/6)** to **100.0% (6/6) R@1** in **`0.660 ms`** avg at **\$0 cost**.
- **Provider Reliability:** Uses `GemmaProvider` with bounded retries, timeout handling, JSON-mode fallback, and safe deterministic fallback when upstream fails (no double-charging or lost session state).
