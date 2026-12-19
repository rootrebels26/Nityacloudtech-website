# Nitya CloudTech — Interview Quality & Live Gemini/Gemma Report

**Date:** 2026-12-19

---

## 1. Live AI Provider Verification (`api.aitklabs.in`)
- **Configured Provider / Model**: `AI_PROVIDER=gemma`, `AI_MODEL=google/gemma-4-26b-a4b-it`, `AI_BASE_URL=https://api.aitklabs.in/v1`.
- **Live JSON Ping (`GemmaProvider.complete`)**: `200 OK`, `44` tokens, `{"ok": true}` — **PASS**.
- **Live Question Generation (`interview_service.generate_questions`)**: `3,392 ms`, `361` tokens, `local_fallback=False`, generated project-specific question referencing candidate's `"Lakehouse Monitor"` 3-minute drift-detection achievement — **PASS**.
- **Live Answer Evaluation (`interview_service.evaluate_answer`)**: `4,427 ms`, `541` tokens, `local_fallback=False`, returned `score=85.0`, `technical`, `communication`, `clarity`, `strengths`, `improvements`, `ideal_answer` — **PASS**.

---

## 2. Five Mock Interview Modes Verified
Tested end-to-end in `backend/tests/test_interview_five_modes_and_report_validation.py`:
1. **`hr_behavioral`** (`behavioral` opening + personalized welcome) — **PASS**
2. **`technical`** (`technical` opening + role stack context) — **PASS**
3. **`project_deep_dive`** (`Project` opening ranked by role & JD alignment) — **PASS**
4. **`company_job`** (`company_fit` opening aligned to company & JD) — **PASS**
5. **`full_length`** (`Project` opening + multi-stage adaptive flow) — **PASS**

---

## 3. Project Ranking & Final Report Validation
- **Project-to-Role Ranking (`rank_projects_for_role`)**: Correctly ranked `"Lakehouse Delta Pipeline"` above `"Personal Portfolio Site"` and `"Todo CLI"` for a `Data Engineer` role — **PASS**.
- **Deterministic Report Validation (`validate_report_consistency`)**: Verified `questions_asked=2`, `questions_answered=1`, `questions_unanswered=1`, `unanswered_questions=[2]`, `evidence_trail` length `2`, and exact arithmetic average `84.0` — **PASS**.
- **Suite Result**: `24 passed, 0 failed` across `test_interview_five_modes_and_report_validation.py`, `test_conversational_interview.py`, `test_ai.py`, and `test_chatbot_and_interviewer_coverage.py`.
