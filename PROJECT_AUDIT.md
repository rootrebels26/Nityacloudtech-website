# PROJECT_AUDIT.md — Nitya CloudTech Complete Architecture & Codebase Audit

**Repository:** `nityacloud tech final web with 2 features`  
**Audit Date:** 2026-12-04  

---

## 1. Architecture Inventory

| Layer | Technology & Files | Current Status |
| --- | --- | --- |
| **Frontend & Website** | Next.js 16.1.6 (App Router), React 19.2.3, TypeScript 5, Tailwind CSS 4 (`nitya-cloud-tech/`) | Marketing pages, checkout, student portal (`/dashboard/*`), admin/instructor ERP (`/admin/*`), BFF proxies (`/api/user/proxy/*`, `/api/admin/proxy/*`). |
| **Core Backend API** | FastAPI 0.115.6, SQLAlchemy 2.0.36, Alembic 1.14.0 (`backend/`) | Routers: `auth`, `me`, `student`, `resumes`, `interviews`, `checkout`, `public`, `admin`, `admin_testing`, `admin_courses`, `admin_content`, `analytics`, `chat_ws`, `health`. |
| **Databases** | SQLite (`backend/nitya_dev.db`) for local dev & pytest; MySQL (`mysql+pymysql`) for production | Normalized tables in `backend/app/models/*`; legacy MySQL routes (`mysql2` pool) in `nitya-cloud-tech/src/lib/db.ts`. |
| **Authentication & RBAC** | PyJWT (HS256), bcrypt, `RefreshToken`, HMAC-signed `httpOnly` cookies (`nct_user`, `nct_admin`) | Roles: `SUPER_ADMIN`, `ADMIN`, `INSTRUCTOR`, `STAFF`, `USER`. Password reset tokens via `PasswordResetToken` + `must_change_password`. |
| **AI Provider Layer** | `backend/app/services/ai/` (`AIProvider`, `DeepSeekProvider`, `LocalFallbackProvider`, `telemetry.py`) | Zero external keys required locally (`AI_LOCAL_FALLBACK=true`); DeepSeek HTTP completions when `DEEPSEEK_API_KEY` is supplied. |
| **Resume Engine** | PyMuPDF + `python-docx` + optional Tesseract (`backend/app/services/resume/`) | Local extraction, deterministic `local_ats_score`, server DOCX & PDF export, client A4 preview (`ResumePreview.tsx`). |
| **Interview & Speech** | `backend/app/api/v1/interviews.py`, `question_bank.py`, `Interviewer3D.tsx`, `interviewerVoice.ts` | Three.js procedural avatar with 2D fallback, browser-native `speechSynthesis` & `SpeechRecognition`, text fallback. |

---

## 2. External API Key Audit

| Key / Integration | Where Used | Local Dev Behavior (No Keys) |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | `backend/app/services/ai/deepseek.py` | Handled gracefully by `LocalFallbackProvider` when `AI_LOCAL_FALLBACK=true`. |
| `SMTP_HOST` / `SMTP_USERNAME` / `SMTP_PASSWORD` | `backend/app/services/email.py`, `nitya-cloud-tech/src/lib/mailer.ts` | Skips network SMTP cleanly; password reset & OTP helpers remain non-crashing. |
| `RAZORPAY_*` | `backend/app/api/v1/checkout.py`, Next.js `/api/create_order`, `/api/save_payment` | Payment routes validate signatures when configured; admin can manually grant enrollments/plans locally. |
| `VDOCIPHER_API_SECRET` | `nitya-cloud-tech/src/app/api/recorded/video_access/route.ts` | Legacy recorded-course DRM player; course portal uses HTTPS Google Drive links instead. |
| `@google/generative-ai` (`GEMINI_API_KEY`) | Previously removed from `/api/chatbot-ai`; still listed in `package.json` | **Unused dependency identified for removal.** |

---

## 3. Specific Issues Found in This Audit

### A. Unused Packages & Video/Upload Workflow Cleanup
1. **15 Unused Packages in `nitya-cloud-tech/package.json`:**  
   Repo-wide import scan (`Select-String`) confirmed **0 source imports** for: `@google/generative-ai`, `@react-three/fiber`, `@shadergradient/react`, `bcryptjs`, `camera-control`, `dayjs`, `jsonwebtoken`, `@types/jsonwebtoken`, `next-auth`, `openai` (only matched text in `programData.ts`), `pdfkit`, `@types/pdfkit`, `react-confetti`, `shadergradient`, `sweetalert2`, `swiper`, `three-stdlib`.
2. **Video Material Upload vs. Google Drive Links (`backend/app/api/v1/admin_courses.py`):**  
   - No `.zip` video bundler exists in the codebase, while `upload_material` still lists `"video"` as a `kind` for file uploads and `CourseMaterial` lacks `description` and `is_pinned` metadata and a dedicated HTTPS Google Drive link creation/pinning workflow (currently Drive links live only in `ClassResource` or `Course.recording_drive_link_enc`, whereas `admin/courses/page.tsx` only shows PDF upload).

### B. AI Cost & Minute-Billing Inefficiencies
1. **Wall-Clock Billing Bug (`backend/app/api/v1/interviews.py` lines 130–133):**  
   `_elapsed_minutes()` bills `ceil((now - session.started_at) / 60)`, meaning idle periods, user pauses, connection drops, and setup latency all consume student interview minutes. No active heartbeat, pause/resume state, grace period, or idempotent atomic billing guard exists.
2. **2 LLM Calls Per Interview Turn (`interviews.py` + `interview_service.py`):**  
   Every answer turn executes two separate model calls: `evaluate_answer()` (`max_tokens=900`) followed by `_next_question()` (`max_tokens=1400`), doubling system prompt overhead and latency.
3. **Question Bank Bypassed on Opening Turn:**  
   Even when `LocalQuestionBankRetriever` retrieves matching curated questions from `interview_question_bank`, `start_interview()` still invokes an LLM call to generate question #1.
4. **No Bounded Multi-Operation AI Cache & Transcript Re-send:**  
   Only `ats_analysis` uses an unbounded dict `_ATS_CACHE` (`_ATS_CACHE` never evicts old entries). `evaluate_answer`, `improve_summary`, `improve_bullets`, `generate_resume`, and compact rolling interview context have no bounded `CacheService` or duplicate-answer skip logic.

### C. Database Query & Performance Findings
1. **N+1 Query in Course Chat (`backend/app/api/v1/student.py` lines 65–74, 264):**  
   `_message_dict()` calls `_read_count(db, message)` per message — executing up to **50+ separate `COUNT(*)` SQL queries** on every `course_room()` load and 5-second poll!
2. **Missing Hot-Path Indexes:**  
   `InterviewSession` lacks `(user_id, status)` composite index for active-session recovery; `CourseMessage` lacks `(course_id, is_pinned, deleted_at)`; `AIUsageLog` lacks `(product, created_at)`.
3. **Frontend Test Coverage Gap:**  
   Backend has 97 passing pytest checks, while `nitya-cloud-tech` has only `tsc` and `eslint` checks with no automated unit/route tests or AI cost regression tests.
