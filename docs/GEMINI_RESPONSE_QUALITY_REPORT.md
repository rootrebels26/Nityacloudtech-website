# Nitya CloudTech — Gemma/Gemini API Response Quality Report

**Date:** 2026-12-19  
**Provider / Model:** `AI_PROVIDER=gemma`, `AI_MODEL=google/gemma-4-26b-a4b-it`, `AI_BASE_URL=https://api.aitklabs.in/v1`

## Live API Checks Executed
1. **Gateway 404 Fix (`gemma.py`)**: `gemini/gemma-4-26b-a4b-it` returned HTTP `404` on `api.aitklabs.in`; updated `backend/.env` to `google/gemma-4-26b-a4b-it` and added automatic `404` fallback + `response_format` strip-and-retry.
2. **Live JSON Ping**: `200 OK`, `44` tokens, `{"ok": true}` — **PASS**.
3. **Live Question Generation (`generate_questions`)**: `3,392 ms`, `361` tokens, `local_fallback=False`, generated project-specific question referencing candidate's `"Lakehouse Monitor"` 3-minute drift-detection achievement — **PASS**.
4. **Live Answer Evaluation (`evaluate_answer`)**: `4,427 ms`, `541` tokens, `local_fallback=False`, returned `score=85.0`, `technical`, `communication`, `clarity`, `strengths`, `improvements`, `ideal_answer` — **PASS**.
