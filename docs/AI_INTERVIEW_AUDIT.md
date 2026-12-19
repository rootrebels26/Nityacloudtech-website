# Nitya CloudTech — AI Interview Coach Technical Audit

**Date:** 2026-12-19  
**Scope:** End-to-end audit of `Resume Upload -> Extraction -> Profile Validation -> Role & Company Selection -> Question Discovery -> Welcome -> Project Deep-Dive -> Technical/Behavioural Conversation -> Evaluation -> Final Report`.

---

## 1. Architecture Verified
- **Frontend**: `nitya-cloud-tech/src/app/dashboard/interview/page.tsx` and `nitya-cloud-tech/src/Components/interviewer/InterviewCoachStudio.tsx` (supports 2D/3D stage, voice/text dialogue, scratchpad, camera proctoring, tab detection, 5 mock interview modes, and session history/reports).
- **Backend API**: `backend/app/api/v1/interviews.py` (`/templates`, `POST ""`, `/{id}/answer`, `/{id}/converse`, `/{id}/hint`, `/{id}/heartbeat`, `/{id}/pause`, `/{id}/resume`, `/{id}/finish`, `/{id}/report`, `/analyse-resume`, `/transcribe`).
- **AI Services**: `backend/app/services/ai/` (`gemma.py`, `interview_service.py`, `conversation_service.py`, `interview_personalization.py`, `live_scraper.py`, `resume_service.py`, `cache_service.py`).
- **Shared Extraction**: `backend/app/services/resume/unified_extractor.py` (shared between AI Resume Builder and AI Interview Coach).

---

## 2. Defects Discovered & Fixed

| Severity | Component | Defect | Fix & Status |
| :--- | :--- | :--- | :--- |
| **Critical** | `gemma.py` | `gemini/gemma-4-26b-a4b-it` returned HTTP `404` on `api.aitklabs.in` (gateway routing to deprecated `gpt-5-nano`), and `response_format` triggered `404` on unsupported endpoints. | **FIXED** — Updated `AI_MODEL=google/gemma-4-26b-a4b-it` in `backend/.env` and added automatic `404` fallback + `response_format` strip-and-retry in `GemmaProvider.complete()`. Verified live `200 OK`. |
| **High** | `interview_service.py` | `evaluate_and_next` crashed with `AttributeError: 'list' object has no attribute 'lower'` when `extract_answer_bridge` returned a `list[str]`. | **FIXED** — Normalized `matched_terms` to `first_term` and guarded `isinstance(salient, str)`. |
| **High** | `resume_service.py` | `compact_resume_for_ai` dropped `tech_stack`/`technologies`, `highlights`, and `description` from resume `projects`, leaving the Interviewer blind to project tech stacks. | **FIXED** — Preserved `tech_stack` and `bullets`/`highlights`/`description` in `compact_resume_for_ai`. |
| **High** | `interviews.py` / `interview_personalization.py` | `first_project_question` always picked `projects[0]` regardless of role/JD relevance, and no explicit 5-mode selector existed. | **FIXED** — Added `rank_projects_for_role`, `mode_opening_question`, and `interview_mode` (`hr_behavioral`, `technical`, `project_deep_dive`, `company_job`, `full_length`) across backend + `InterviewCoachStudio.tsx`. |
| **Medium** | `interview_service.py` | `build_deep_report` lacked explicit `questions_unanswered`, `unanswered_questions`, `evidence_trail`, and programmatic consistency verification. | **FIXED** — Added `questions_unanswered`, `unanswered_questions`, `evidence_trail`, and `validate_report_consistency(report, turns)`. |

---

## 3. Security, Privacy & Metering
- **Auth & IDOR Isolation**: Every session endpoint uses `_owned(db, user, session_id)`; verified `test_interview_session_idor_isolation` returns `404` for cross-user access and `401` for unauthenticated requests.
- **SSRF & Polite Scraping**: `live_scraper.py` restricts to public HTTPS, blocks private/loopback/metadata IPs, checks `robots.txt`, throttles per host, and caches results in `interview_question_bank` + `ai_cache`.
- **Metering**: Minute-wise heartbeat accumulation caps idle gaps (`DEFAULT_MAX_HEARTBEAT_GAP_SECONDS`) and respects `is_admin_unlimited` and `is_free_mode`.
