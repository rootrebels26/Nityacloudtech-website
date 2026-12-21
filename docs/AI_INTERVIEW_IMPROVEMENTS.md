# AI Interview Coach — Prioritized Improvements

## Already Completed & Verified in This Session
1. **`POST /api/v1/interviews/analyse-resume` (`interviews.py`):** Fixed `data.get("name")` precedence (was ignoring extracted name), expanded `skills[:80]`, and exposed `extraction_status`, `ocr_used`, `page_provenance`, `quality_report`, and `knowledge_graph`.
2. **Long-Resume BM25 Evidence Retrieval (`evidence_retriever.py`):** `33.3% → 100.0%` R@1 on 9-job resume (`0.660 ms` avg, \$0 cost).
3. **Verified Live Gemma 4 26B Conversation & Report:** `13.78s` E2E, `927` tokens, zero duplicate billing on double-finish.

## Recommended Next Targeted Fixes
1. Omit or mark `confidence: null` in `finish_interview()` reports when the session contains text-only turns (no audio/voice telemetry).
2. Decide product policy on `duration_minutes` lower bound (keep `>= 5` or allow `>= 2` for quick practice mode).
3. Execute a browser Playwright pass covering microphone/voice mode + live report PDF download on Hostinger KVM 1 staging.
