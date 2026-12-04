# AUDIT_REPORT.md — Nitya CloudTech Full-Stack Audit

**Audit Date:** 2026-12-04  
**Scope:** Complete repository (`backend/`, `nitya-cloud-tech/`, `deploy/`, `docker-compose.yml`)

---

## 1. Discovered Architecture

| Layer | Technology & Entry Point | Notes |
| --- | --- | --- |
| **Frontend / Website / Portals** | Next.js 16.1.6 (App Router, React 19, TypeScript 5, Tailwind CSS 4) in `nitya-cloud-tech/` | Public marketing/course/checkout pages, `/login`, `/signup`, `/dashboard/*` (student), `/admin/*` (admin & instructor), BFF proxies under `/api/*`. |
| **Core Business API** | FastAPI 0.115.6 + SQLAlchemy 2.0.36 + Alembic 1.14.0 in `backend/` | Routers in `backend/app/api/v1/`: `auth`, `me`, `student`, `resumes`, `interviews`, `checkout`, `public`, `admin`, `admin_courses`, `admin_content`, `analytics`, `chat_ws`, `health`. |
| **Database** | SQLite (`sqlite:///./nitya_dev.db`) for local dev/tests; MySQL (`mysql+pymysql://...`) in Docker/production | Dialect-neutral SQLAlchemy 2.x models across `identity`, `billing`, `catalog`, `commerce`, `content`, `room`, `ai`. Legacy Next.js routes also query `mysql2` (`nitya-cloud-tech/src/lib/db.ts`). |
| **Authentication & RBAC** | PyJWT (HS256) + bcrypt (cost 12) + DB-backed `RefreshToken` + HMAC-signed httpOnly cookies (`nct_user`, `nct_admin`) | Roles: `SUPER_ADMIN`, `ADMIN`, `INSTRUCTOR`, `STAFF`, `USER`. Backend enforces role & `RolePermission` checks on `/admin/*`; Next.js `middleware.ts` gates cookie presence. |
| **AI Provider Layer** | `backend/app/services/ai/` (`AIProvider` protocol, `DeepSeekProvider`, `resume_service`, `interview_service`, `prompt_service`) | **Conflict found:** `nitya-cloud-tech/src/app/api/chatbot-ai/route.ts` still calls `@google/generative-ai` (`GEMINI_API_KEY`) directly instead of using DeepSeek/local fallback. |
| **Resume Parsing** | `backend/app/services/resume/` (`extract.py`, `parse.py`) | Local PyMuPDF + `python-docx` + optional Tesseract OCR + deterministic `local_ats_score`. |
| **Speech & Avatar** | `nitya-cloud-tech/src/Components/interviewer/Interviewer3D.tsx` + `src/lib/interviewerVoice.ts` | Browser-native `window.speechSynthesis`, `SpeechRecognition`/`webkitSpeechRecognition`, and Three.js procedural 3D interviewer. |
| **Deployment** | `deploy/nginx.conf`, `deploy/nct-api.service`, `deploy/backup.sh`, `docker-compose.yml` | Hostinger Ubuntu VPS topology: Nginx reverse proxy -> Next.js (`:3000`) + FastAPI/Uvicorn (`:8000`) + MySQL. |

---

## 2. Baseline Verification Results (Pre-Edit)

| Check | Command | Result |
| --- | --- | --- |
| Backend unit/integration suite | `backend\venv\Scripts\python.exe -m pytest -q` | **89 passed** (using `FakeProvider` mocks; note: Windows sandbox blocks loopback `socketpair` so `TestClient` requires running outside sandbox or on host). |
| Frontend TypeScript check | `nitya-cloud-tech\node_modules\.bin\tsc.cmd --noEmit` | **Exit 0** (0 type errors). |
| Frontend ESLint | `cd nitya-cloud-tech && npm run lint` | **Failed (exit 1)**: **41 errors, 24 warnings** (`react-hooks/set-state-in-effect`, `@typescript-eslint/no-explicit-any`, unused imports). |

---

## 3. Critical & High-Severity Findings

### Broken Functionality
1. **BUG-01 (CRITICAL) — Broken AI BFF Proxy Routing:**  
   `nitya-cloud-tech/src/app/api/user/proxy/[...path]/route.ts` unconditionally rewrites every path to `/api/v1/me/...`. However, `resumes.py` is mounted at `/api/v1/resumes` and `interviews.py` at `/api/v1/interviews`. Every call from `/dashboard/resume` and `/dashboard/interview` returns **404 Not Found**.
2. **BUG-02 (CRITICAL) — Chatbot Hard-Depends on Gemini Key:**  
   `nitya-cloud-tech/src/app/api/chatbot-ai/route.ts` initializes `new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)` and returns HTTP 500 when unset, violating the strict single-provider (DeepSeek) + local-run-without-API-key requirement.
3. **BUG-03 (HIGH) — Incomplete Resume Builder UI & Export:**  
   `/dashboard/resume` currently supports only file upload, extraction summary, list, and delete. Missing: structured editing, unsaved-edits guard, confirmation before AI overwrite, JD matching & ATS breakdown UI, AI generation/bullet optimization UI, template selection & preview, PDF export matching preview, and DOCX export.
4. **BUG-04 (HIGH) — Incomplete Interview Coach Flow & Recovery:**  
   `/dashboard/interview` lacks resume upload/selection, job description input, adaptive follow-up questions referencing resume projects/answers, question bank/retrieval metadata, active session recovery, rich feedback report UI, and full SpeechSynthesis/Recognition controls (voice picker, rate, pitch, pause/resume/stop, timeout/permission error handling).
5. **BUG-05 (HIGH) — Missing Forgot Password & Unified SMTP:**  
   No forgot-password, reset-token, or reset-password routes exist in `backend/app/api/v1/auth.py` or Next.js. `backend` has no SMTP mailer service supporting `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM`.
6. **BUG-06 (HIGH) — Local Run Blocked When API Keys Are Unset:**  
   With `DEEPSEEK_API_KEY=` empty in `backend/.env`, AI endpoints fail with 503 instead of offering an explicit local offline/heuristic fallback mode so the developer can run and test the entire app locally before adding keys.
7. **BUG-07 (MEDIUM) — Orphaned Resume Files on Delete:**  
   `DELETE /api/v1/resumes/{resume_id}` deletes the DB row without removing the uploaded file under `uploads/resumes/<user_id>/`.
8. **BUG-08 (MEDIUM) — Dead Code in WebSocket Handler:**  
   `backend/app/api/v1/chat_ws.py` lines 275–291 contain unreachable duplicate authorization code after `finally: db.close()`.

### Security & RBAC Gaps
1. **SEC-01 (HIGH) — Missing Course Ownership Checks in `admin_courses.py`:**  
   `delete_material`, `list_messages`, and `toggle_pin` check `require_course_manager` without calling `_manageable(db, admin, course_id)`, allowing an instructor to modify or read another instructor's course resources/messages. `download_material` checks `user.is_admin` only, blocking course-owning instructors.
2. **SEC-02 (HIGH) — Missing Instructor Onboarding & Password Reset Controls:**  
   No `must_change_password` flag for admin-assigned temporary passwords, and no secure admin password-reset endpoint.
3. **SEC-03 (MEDIUM) — Chatbot Leads Route Over-Privileged & Unpooled:**  
   `nitya-cloud-tech/src/app/api/admin/chatbot-leads/route.ts` allows `INSTRUCTOR` sessions to read/update marketing leads and opens unpooled `mysql.createConnection` per request.
4. **SEC-04 (MEDIUM) — Proxy Path Hardening & Rate Limits:**  
   `/api/user/proxy/*` and `/api/admin/proxy/*` should validate path segments against traversal (`..`) and restrict `/api/user/proxy/*` to allowed prefixes (`me`, `resumes`, `interviews`). `/api/contact` lacks IP rate limiting.
5. **SEC-05 (MEDIUM) — Session Token Lifetime Mismatch:**  
   Access JWT expires in 15 minutes (`ACCESS_TOKEN_MINUTES=15`) while `nct_user` / `nct_admin` cookies last 30 minutes without refresh handling in the Next.js proxy.

### Admin ERP & Course Portal Gaps
1. **Admin Dashboard Missing Capabilities:**  
   - Student drill-down (enrolled courses, usage, manual course assignment/revocation, product access overrides).  
   - Instructor assignment to courses (`instructor_user_id`), temp password assignment & password reset.  
   - AI API usage & approximate cost telemetry, failed API request logs, application health & background jobs view, administrative diagnostics, audit log UI (`/admin/activity`).  
   - **Admin Product Testing Center** (`/admin/testing`) isolated from student quotas and records.
2. **Course Portal & UI Consistency:**  
   - Several admin & dashboard screens (`admin/users`, `admin/courses`, `admin/plans`, `admin/orders`, `admin/popups`, `admin/settings`, `admin/analytics`, `dashboard/courses/[slug]`, `dashboard/interview`) use hardcoded dark Tailwind classes (`bg-slate-900`, `text-white`) instead of `--ui-*` theme variables, breaking light mode.
   - Course room does not surface assigned instructor name/info clearly or provide a dedicated instructor course-management experience separate from admin business tools.

---

## 4. Post-Optimization Verification Results

| Check | Command | Result |
| --- | --- | --- |
| Backend unit/integration suite | `cd backend; .\venv\Scripts\python.exe -m pytest -q` | **Exit 0 — 97 passed, 0 failed** (97 `.` across `[100%]`, using fake/mock AI & SMTP providers where configured). |
| Alembic migration chain | `cd backend; .\venv\Scripts\python.exe -m alembic heads` | **Exit 0 — `d4e2f8a1c902 (head)`** |
| Frontend TypeScript check | `cd nitya-cloud-tech; .\node_modules\.bin\tsc.cmd --noEmit` | **Exit 0 — 0 errors** |
| Frontend ESLint check | `cd nitya-cloud-tech; npm run lint` | **Exit 0 — 0 errors** (18 pre-existing warnings in legacy public pages only; 0 errors/warnings in modified portal, AI, and API files). |
| Frontend Production Build | `cd nitya-cloud-tech; npm run build` | **Exit 0 — Compiled successfully, 66/66 static routes generated**. |

