# AI Interview Coach — Live Feedback Quality Audit

**Session Model:** `google/gemma-4-26b-a4b-it` (`local_fallback: false`, `927` tokens)

## What Was Genuinely Strong
- **Resume Personalization:** Opening question cited the exact uploaded project (`"Customer Churn Prediction"`), dataset context, and role (`Data Scientist`).
- **Evidence-Grounded Critique:** Penalized list-like answers that skipped architecture/trade-offs (`score = 45.0`) instead of rewarding keywords.
- **Actionable Output:** Generated specific `strengths`, `improvements`, `ideal_answer`, `evidence_trail`, `practice_questions` (5 tailored questions), `technical_gaps`, `communication_weaknesses`, `topics_to_revise`, and `how_to_prepare`.
- **Zero Hallucinated Experience:** Referenced only details the candidate actually provided (`7,000 telecom records`, `median imputation`, `F1-score`, `Logistic Regression`, `Random Forest`).

## Genuine Defects Found
1. **Text-only `confidence` field (`45.0`):** The report emits a `confidence` numeric score identical to `technical` and `communication` even for a text-only interview. Should be labeled `N/A` / omitted when no audio was analyzed.
2. **Minimum duration floor (`duration_minutes >= 5`):** 2-minute interviews are rejected with `HTTP 422`.
3. **Sub-minute billing granularity:** Short `13.78s` test sessions rounded down to `0` billed minutes (safe against overcharging, verify whether intended policy matches billing docs).
