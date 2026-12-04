# OPTIMIZATION_PLAN.md — Prioritized Incremental Engineering Roadmap

**Principle:** Preserve all existing routes, schemas, data, and UI identity while shipping verifiable, low-risk improvements incrementally.

---

## Priority 1 — Package Bloat & Video/Drive Cleanup
1. **Uninstall unused frontend dependencies (`nitya-cloud-tech/package.json`):**  
   Remove the 15 unused packages (`@google/generative-ai`, `@react-three/fiber`, `@shadergradient/react`, `bcryptjs`, `camera-control`, `dayjs`, `jsonwebtoken`, `@types/jsonwebtoken`, `next-auth`, `openai`, `pdfkit`, `@types/pdfkit`, `react-confetti`, `shadergradient`, `sweetalert2`, `swiper`, `three-stdlib`).
2. **Restrict `upload_material` to non-video documents & upgrade Google Drive references:**  
   - Disallow `"video"` file upload kind in `backend/app/api/v1/admin_courses.py`; keep video/recording sharing exclusively via validated, SSRF-hardened HTTPS Google Drive links.
   - Add `description` and `is_pinned` to `CourseMaterial` (`backend/app/models/catalog.py` + Alembic migration), plus `POST /api/v1/admin/courses/{course_id}/materials/link` and `POST /api/v1/admin/courses/{course_id}/materials/{material_id}/pin`.
   - Expose Drive link materials + pinning controls in `/admin/courses/[id]` and render pinned/all Drive links with honest sharing notices in `/dashboard/courses/[slug]`.

## Priority 2 — AI Provider Abstraction, Caching & Cost Minimization
1. **Bounded `CacheService` (`backend/app/services/ai/cache_service.py`):**  
   Thread-safe bounded LRU+TTL cache (default 512 entries) with hit/miss metrics so ATS checks, unchanged summary/bullet/generation calls, identical interview evaluations, and question bank lookups never pay twice or leak memory.
2. **Interview Coach Call & Token Reduction (`interview_service.py`, `prompt_service.py`, `interviews.py`):**  
   - **Bank-first Q1:** Serve opening/calibrated bank questions directly when curated match exists (0 LLM tokens).
   - **Deterministic Empty/Skip/Short-Answer Guard:** Score empty, `"skip"`, `"pass"`, `"i don't know"`, and `< 3`-word answers deterministically (0 LLM calls).
   - **Single-Call Turn Pipeline (`evaluate_and_next`):** Combine answer evaluation + compact rolling summary update + contextual follow-up into one schema-validated JSON call (`max_tokens=550`) when bespoke follow-up is needed (or 0 follow-up tokens when next question comes from bank).
   - **Rolling Summary State:** Maintain `context_summary` and `competency_scores_json` on `InterviewSession` so prompt size stays bounded across 10/30/60-minute interviews.

## Priority 3 — Authoritative Active-Time Minute Billing
1. **Server-side active seconds tracking (`interviews.py`, `InterviewSession.billing_meta_json`):**  
   - Add `/heartbeat`, `/pause`, `/resume` endpoints with configurable `grace_seconds` (`30s`), `max_heartbeat_gap_seconds` (`90s`), and `max_duration_minutes`.
   - Never count idle gaps, disconnected sessions, paused periods, or pre-start setup time.
   - Use DB row locking (`with_for_update()`) + idempotent delta calculation so retries/refreshes/concurrent calls cannot double-bill minutes.

## Priority 4 — Database, Backend & Frontend Performance + Local Demo Labels
1. **Eliminate N+1 read counts in `student.py`:** Batch `CourseChatRead` aggregation into a single query per room/poll response.
2. **Add composite DB indexes + Alembic migration:** `(user_id, status)` on `interview_sessions`, `(course_id, is_pinned, deleted_at)` on `course_messages`, `(product, created_at)` on `ai_usage_logs`.
3. **Clear Demo / Local AI Mode Badges:** Prominently label offline fallback responses (`Demo / Local Mode — Not Real AI`) across Resume Builder, Interview Coach, Admin Testing Center, and Chatbot; add `GET /api/v1/public/ai-health`.
4. **Frontend UX & Debouncing:** Add Pause/Resume + Heartbeat timer + AbortController/dedup to `/dashboard/interview`, and verify zero console/lint/type errors.

## Priority 5 — Comprehensive Testing & Verification
1. **Cost Regression Tests (`backend/tests/test_cost_and_billing.py`):** Verify LLM call counts, bounded token usage across multi-turn interviews, 100% cache hits on repeats, active-minute billing accuracy, idle/pause exclusion, and concurrency/retry safety.
2. **Frontend Tests:** Automated Node test runner suite validating URL sanitization, proxy traversal protection, resume schema normalization, and AI voice/state logic.
3. **Full Validation:** Run `pytest`, `alembic heads`, `tsc --noEmit`, `npm run lint`, `npm test`, and `npm run build`.
