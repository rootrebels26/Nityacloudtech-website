# IMPLEMENTATION_PLAN.md — Prioritized Optimization Roadmap

**Goal:** Incrementally optimize, security-harden, complete, and verify the Nitya CloudTech platform while preserving all existing routes, data, and branding, and ensuring full local runnability without requiring external API keys.

---

## Phase 1 — Backend Foundation, Security, Auth, SMTP & Local-Ready AI
1. **Configuration & Env Compatibility (`backend/app/core/config.py`, `.env.example`, `.env`):**
   - Support `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME` (and alias `SMTP_USER`), `SMTP_PASSWORD`, `SMTP_FROM` (and alias `EMAIL_FROM`).
   - Add `AI_LOCAL_FALLBACK` (enabled by default in non-production when `DEEPSEEK_API_KEY` is empty, or selectable explicitly) so the app works locally without an API key while keeping real provider outage errors (`503 PROVIDER_UNAVAILABLE`) intact when a key is configured and fails.
2. **AI Telemetry & Provider Abstraction (`backend/app/services/ai/`, `backend/app/models/ai.py`):**
   - Record AI request logs (`AIUsageLog` table: user/actor, product, operation, provider, model, prompt/completion tokens, estimated INR/USD cost, latency ms, success/error status, is_admin_test flag) without logging secrets or raw PII.
   - Enhance `DeepSeekProvider` with exponential backoff retries, strict timeouts, and request deduplication cache for identical read-only prompts.
   - Add a `LocalFallbackProvider` / deterministic fallback helpers for local dev without API keys (explicitly tagged `mode: "local_fallback"`).
3. **Auth, Forgot Password, Temp Passwords & RBAC (`backend/app/api/v1/auth.py`, `backend/app/services/email.py`, `backend/app/models/identity.py`):**
   - Add `must_change_password` on `User` and `PasswordResetToken` (SHA-256 hashed cryptographically random token, 30-min expiry, one-time use).
   - Add `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`, `POST /api/v1/auth/change-password`.
   - Implement SMTP service (`backend/app/services/email.py`) using configured SMTP credentials with graceful dev fallback (logs safe reset confirmation notice without credentials or raw secrets in production).
   - Add Alembic migration for all new columns/tables + update `sync_dev_sqlite_schema.py` compatibility.
4. **Course Authorization & File Cleanup (`backend/app/api/v1/admin_courses.py`, `resumes.py`, `chat_ws.py`):**
   - Enforce `_manageable()` on `delete_material`, `list_messages`, `toggle_pin`, and allow course-owning instructors in `download_material`.
   - Allow admins to assign `instructor_user_id` on courses.
   - Clean up uploaded resume file on `DELETE /api/v1/resumes/{id}`.
   - Remove dead code in `chat_ws.py`.

---

## Phase 2 — Admin Full Control & Product Testing Center
1. **Backend Admin API (`backend/app/api/v1/admin.py`, `backend/app/api/v1/admin_testing.py`):**
   - Student/Instructor CRUD enhancements: assign temp password (`must_change_password=True`), secure password reset trigger, view user detail (enrollments, subscriptions, usage), manual course enrollment/revocation, product access & usage limit configuration.
   - Monitoring endpoints: AI API usage & approximate cost summary, failed AI requests, system health & diagnostics (DB, disk, SMTP, AI provider, upload dir, WebSocket hub), background job status/history, audit logs with pagination/filtering.
   - **Admin Testing Center endpoints** (`/api/v1/admin/testing/*`): isolated sandbox execution for Resume Builder (parse, generate, optimize, ATS, template check, PDF/DOCX test) and Interview Coach (resume extraction, question retrieval/generation, TTS/STT diagnostics, evaluation, follow-up, report, recovery check) that **never** touch student records or deduct student credits.
2. **Frontend Admin UI (`nitya-cloud-tech/src/app/admin/(dashboard)/`):**
   - Upgrade `/admin/users` (student/instructor tabs, temp password modal, password reset, student drill-down & course assignment).
   - Upgrade `/admin/settings` (product availability toggles, usage limits, AI config status).
   - Add `/admin/testing` (Admin Product Testing Center).
   - Add `/admin/monitoring` (AI usage/cost, failed requests, system health, background jobs, audit logs).
   - Update `/admin/courses` to allow assigning an instructor to a course.
   - Normalize theme tokens (`--ui-*`) across admin screens for light/dark parity.

---

## Phase 3 — AI Resume Builder Optimization
1. **Backend (`backend/app/api/v1/resumes.py`, `backend/app/services/ai/resume_service.py`, `backend/app/services/resume/`):**
   - Add Pydantic schema validation for structured resume payloads and AI outputs.
   - Improve deterministic `local_ats_score` with detailed breakdowns (contact, summary, skills, experience, impact, structure, JD keyword coverage, actionable suggestions, honest disclaimer).
   - Add server-side DOCX export (`POST /api/v1/resumes/{id}/export/docx` using `python-docx`) and clean HTML/print-ready PDF support matching preview.
   - Add request deduplication for duplicate concurrent AI submissions.
2. **Frontend (`nitya-cloud-tech/src/app/dashboard/resume/page.tsx` + components):**
   - Full workspace: Upload/Import, Structured Editor (Contact, Summary, Skills, Experience, Projects, Education, Certifications), Unsaved-changes guard (`beforeunload` + confirmation before AI overwrite), AI Summary/Bullet Optimizer, Full Resume Tailoring, Job Description ATS Analyzer (score breakdown + matched/missing keywords + suggestions), Template Selector (Classic, Modern, Minimal) with live A4 preview, PDF export (print/window stylesheet or `pdf-lib`/html print matching preview) & DOCX download.

---

## Phase 4 — AI Interview Coach, Question Retrieval & Realistic Local Avatar
1. **Question Retrieval & Adaptive Interview (`backend/app/services/ai/question_bank.py`, `backend/app/api/v1/interviews.py`):**
   - Curated local question bank with metadata (`source_url`, `retrieved_at`, `category`, `company`, `role`, `difficulty`, `confidence`, `summary`).
   - Provider-neutral `QuestionRetriever` interface (uses curated bank + optional public search when enabled and reachable, never bypassing auth/CAPTCHA/paywalls).
   - Resume attachment (`resume_id` or inline upload/extraction) + optional `job_description` on `InterviewSession`.
   - Adaptive `interview_service` prompts referencing candidate resume projects, skills, experience, JD, and prior answers to generate tailored questions and contextual follow-ups.
   - Active session recovery (`GET /api/v1/interviews?status=active` / resume latest active session).
2. **Interviewer Avatar & Speech (`nitya-cloud-tech/src/Components/interviewer/Interviewer3D.tsx`, `src/lib/interviewerVoice.ts`, `src/app/dashboard/interview/page.tsx`):**
   - Upgrade `Interviewer3D` + `useInterviewerVoice`: natural blinking, subtle idle breathing/sway, listening/thinking/speaking/waiting/success/error states, smoother approximate mouth/jaw animation driven by `SpeechSynthesisUtterance` `onboundary` + syllable cadence fallback (never claiming phoneme-level sync).
   - Full browser speech controls: voice selector, rate & pitch sliders, pause/resume, stop speaking, mic permission check, recognition timeout & error handling, seamless text-mode fallback, cancel previous speech before new utterances.
   - Rich setup (resume picker/uploader, JD input, role, company, level, difficulty, duration) + session recovery banner + structured final feedback report.

---

## Phase 5 — Course Portal, Chat, Chatbot, Security & Lint Cleanup
1. **BFF Proxies & Auth Flow (`nitya-cloud-tech/src/app/api/`):**
   - Fix `/api/user/proxy/[...path]` routing allow-list (`me`, `resumes`, `interviews`) + path traversal check.
   - Replace Gemini dependency in `/api/chatbot-ai` with backend DeepSeek / local FAQ fallback (no extra API keys).
   - Add `/forgot-password` and `/reset-password` UI pages + link on `/login`.
   - Harden `/api/admin/chatbot-leads` (admin-only, pooled DB) and `/api/contact` (rate limiting).
2. **Course Portal & Chat (`backend/app/api/v1/student.py`, `nitya-cloud-tech/src/app/dashboard/courses/[slug]/page.tsx`):**
   - Display assigned instructor info, validated/sanitized meeting & Drive links, WebSocket + polling chat with pagination ("Load older"), edit/delete within window, read receipts, and `--ui-*` light/dark theme alignment.
3. **Lint, Tests & Build Verification:**
   - Fix all ESLint errors and warnings in `nitya-cloud-tech`.
   - Expand backend pytest suite (auth/forgot-password, RBAC ownership, admin testing center, resume DOCX/ATS/cleanup, interview resume-adaptive + question bank + recovery, SMTP mock tests).
   - Run full `pytest`, `tsc --noEmit`, `npm run lint`, and `npm run build`.
