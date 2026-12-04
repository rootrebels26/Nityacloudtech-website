# API_COST_OPTIMIZATION.md — Nitya CloudTech AI Cost Architecture & Benchmarks

**Objective:** Minimize AI token consumption and API calls per Resume Builder action and per minute of Interview Coach usage while maintaining personalized coaching quality and strict backend billing accuracy.

---

## 1. Configurable Pricing Model (Conservative Reference Baseline)

All telemetry logs record `prompt_tokens`, `completion_tokens`, provider/model, latency, and estimated INR cost (`AIUsageLog`) at configurable rates (defaults in `telemetry.py`: `₹0.023 / 1K input tokens` and `₹0.094 / 1K output tokens`, roughly DeepSeek chat pricing at ~₹85/USD). Exact cost varies with active model pricing and prompt size.

---

## 2. Interview Coach Cost Optimizations

1. **Question Bank First (0 LLM Tokens for Opening & Curated Turns):**  
   `LocalQuestionBankRetriever` selects role/difficulty/company-calibrated opening questions directly from `interview_question_bank` without spending an opening LLM call when a strong match exists.
2. **Deterministic Answer Pre-Checks (0 LLM Tokens):**  
   Empty answers, `< 3 words`, `"skip"`, `"pass"`, and `"i don't know"` are scored deterministically with clear coaching feedback without invoking the LLM.
3. **Combined Turn Call (`evaluate_and_next`) — 50% Call Reduction:**  
   Instead of calling `evaluate_answer` (call #1) and `_next_question` (call #2) separately on every turn, a single structured JSON call evaluates the latest answer AND generates the next adaptive follow-up (or signals using the next bank question), cutting per-turn system-prompt overhead and round-trip latency in half.
4. **Compact Rolling Interview Summary (Fixed O(1) Prompt Growth):**  
   `InterviewSession.context_summary` maintains a concise 2-sentence summary + competency scores + asked-question snippets + compact 3-line candidate profile, avoiding quadratic token growth over 30- and 60-minute interviews.
5. **Final Report Generated Once:**  
   `/finish` summarizes from `context_summary` and per-turn score notes (`max_tokens=700`), caches `session.report_json`, and never regenerates on reloads.
6. **CacheService (`cache_service.py`):**  
   Bounded LRU+TTL cache prevents repeat charges for duplicate answer submissions or repeated ATS checks on identical resume + JD pairs.

---

## 3. Resume Builder Cost Optimizations

1. **Deterministic Local Parsing & Local ATS First:** PDF/DOCX extraction, section detection, and baseline keyword coverage run 100% locally (`0` tokens).
2. **Compact Field Extraction (`compact_resume_for_ai`):** Strips `raw_text`, source metadata, and redundant formatting fields before any DeepSeek call.
3. **Content-Hash Caching (`CacheService`):** Hashes `provider + compact_resume + job_description` so identical ATS, summary, or bullet requests hit cache (`0` extra LLM calls).
4. **Preview, Template Switching, PDF & DOCX Exports:** Run client/server deterministically with zero AI calls.

---

## 4. Active-Time Minute Billing (`UsageMeter` Integrity)

- Tracks active seconds server-side via `/heartbeat`, `/pause`, and `/resume` endpoints (`billing_meta_json` on `InterviewSession`).
- **Excludes** pre-start setup, paused intervals, and idle/disconnection gaps exceeding `MAX_HEARTBEAT_GAP_SECONDS` (90s), plus a configurable `grace_seconds` (30s).
- **Authoritative & Idempotent:** Uses database locking and monotonic delta checks so duplicate refreshes or concurrent requests can never double-bill student minutes. AI API cost (`ai_usage_logs`) and customer billing (`minutes_billed` / `usage_records`) are tracked independently.

*(Exact measured token counts, call counts, cache hit rates, and simulated 10/30/60-min interview cost figures are recorded by `backend/tests/test_cost_and_billing.py`.)*
