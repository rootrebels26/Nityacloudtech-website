# AI Interview Coach — Live QA Report

**Date:** 2026-12-21  
**Provider / Model Verified Live:** `gemma` / `google/gemma-4-26b-a4b-it` (`https://api.aitklabs.in/v1`, `local_fallback: false`)  
**Environment:** Isolated temporary SQLite test DB (`nitya_live_qa_*.db`) — production/dev data untouched.  
**Verdict:** **CONDITIONALLY READY**

## End-to-End Flow Executed
1. **Login (`POST /api/v1/auth/login`):** `HTTP 200 OK`
2. **Resume Upload (`POST /api/v1/interviews/analyse-resume`):** `HTTP 200 OK`, **`0` AI calls**, `extraction_status="complete"`, `quality_status="VERIFIED"`, `name="Riya Sharma"` (not account name), `email="riya.sharma@example.org"`, `skills_count=9`, `projects_count=2`, `education=[PES University, B.Tech, Computer Science, 2025, CGPA: 8.6/10]`.
3. **Create Interview (`POST /api/v1/interviews`):**
   - `duration_minutes=2, difficulty="beginner"` → **`HTTP 422`** (backend enforces `duration_minutes >= 5` and `difficulty` in `^(easy|medium|hard)$`).
   - `duration_minutes=5, difficulty="easy"` → **`HTTP 201 Created`**.
4. **Live Multi-Turn Conversation (`POST /api/v1/interviews/{id}/converse`):**
   - Turn 1: `HTTP 200`, **`2,811.0 ms`**
   - Turn 2: `HTTP 200`, **`1,965.5 ms`**
   - Turn 3: `HTTP 200`, **`2,098.6 ms`**
   - Personalized directly to uploaded project **`"Customer Churn Prediction"`**.
5. **Final Report (`POST /api/v1/interviews/{id}/finish`):** `HTTP 200 OK`, `local_fallback=false`, `927` total tokens (`475` prompt + `452` completion), total E2E wall time **`13.78 s`**.
6. **Double-Finish Idempotency (`POST /api/v1/interviews/{id}/finish`):** `HTTP 200 OK`, **zero duplicate charge** (`minutes_used=0`, `minutes_remaining=15`).

## Checks Not Executed
- Browser-level voice/microphone capture was **not** executed in this API-level live test.
- Production Razorpay live charge was **not** executed (never charge real money in QA).
