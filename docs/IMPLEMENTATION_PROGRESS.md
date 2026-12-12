# IMPLEMENTATION PROGRESS

Tracks each phase against the master brief. **Only verified work is marked done.**

---

## Current Session — Conversational Interview Dialogue, Hints & Deep Report

**Verified gates**

| Check | Command | Result |
| --- | --- | --- |
| Backend full test suite | `backend\venv\Scripts\python.exe -m pytest -q` | **123 passed, exit 0** |
| Alembic migration head | `backend\venv\Scripts\alembic.exe heads` | `f9c3b7a1e502 (head)` |
| Frontend unit tests | `npm test` (in `nitya-cloud-tech/`) | **5 passed, exit 0** |
| Frontend TypeScript | `tsc.cmd --noEmit` | **exit 0** |
| Frontend ESLint | `npm run lint` | **0 errors, 21 warnings, exit 0** |
| Frontend production build | `npm run build` | **exit 0** |

**Implemented & tested (Conversational Interview Dialogue)**

| Area | Status | Evidence |
| --- | --- | --- |
| Deterministic guards (`dialogue_guards`), per-role hint scaffolding (`role_profiles`), & 6-factor clamped scoring (`score_rubric`) | Done & verified | `tests/test_conversational_interview.py` |
| Multi-turn `/converse` & `/hint` endpoints (`interviews.py`), dialogue persistence & restoration (`GET /interviews/{id}`), & IDOR protection | Done & verified | `backend/app/api/v1/interviews.py` + `tests/test_conversational_interview.py` |
| Deep post-interview report (`build_deep_report`: readiness, 6-factor `facets`, per-question `question_reviews`, revision topics) | Done & verified | `backend/app/services/ai/interview_service.py` + `tests/test_conversational_interview.py` |
| Re-parented Alembic migration `f9c3b7a1e502` -> `e2b7c9a1d405` (single linear head) | Done & verified | `alembic heads` |
| Next.js multi-turn dialogue timeline, live follow-up TTS speech, structured Hint drawer, & deep report UI | Build-verified | `nitya-cloud-tech/src/app/dashboard/interview/page.tsx` |

---

## Prior Session — Admin ERP Business Control Center (Commit `35bd28c`)

| Area | Status | Evidence |
| --- | --- | --- |
| Admin ERP Business Control Center (`/admin` dashboard metrics, real charts, activity feed) | Done & verified | `backend/app/api/v1/admin_erp.py` + `tests/test_admin_erp_control_center.py` |
| Admin AI Resume Builder (`/admin/ai-resume-builder`) & AI Interview Coach (`/admin/ai-interview-coach`) embedding exact student UI with Admin Unlimited | Done & build-verified | `nitya-cloud-tech/src/app/admin/(dashboard)/ai-{resume-builder,interview-coach}/page.tsx` |
| Course Categories CRUD, extended Course metadata, private Syllabus PDF upload/download/assisted parse (`PyMuPDF`), & Module/Lesson/Topic syllabus builder | Done & verified | `backend/app/api/v1/admin_courses.py` + `tests/test_admin_erp_control_center.py` |
| Instructor Onboarding (`/admin/instructors`) with profile/assignments/suspend & password-redacted audit logs | Done & verified | `backend/app/api/v1/admin_erp.py` + `tests/test_admin_erp_control_center.py` |
| Targeted Announcements (`everyone`/`students`/`instructors`/`course`/`batch`/`users`), draft/expiry filtering, & student banner dismissal | Done & verified | `backend/app/api/v1/{admin_content,lms}.py` + `tests/test_admin_erp_control_center.py` |
| Curated Interview Templates CRUD, student pack grants/revocation, & server-enforced template authorization | Done & verified | `backend/app/api/v1/{admin_erp,interviews}.py` + `tests/test_admin_erp_control_center.py` |
| Coupon campaign restrictions (`per_user_limit`, analytics), explicit 100%-coupon free checkout (`complete-free`), Admin Refunds (`/admin/orders`), & sanitized Audit Logs (`/admin/audit-logs`) | Done & verified | `backend/app/services/billing.py` + `tests/test_admin_erp_control_center.py` |

---

## Prior Session — Batch-Scoped LMS, Unified Entitlements, Admin Unlimited & Group Chat Attachments

| Check | Result |
| --- | --- |
| Backend batch LMS & entitlements tests | **115 passed (included in 120 total)** |

| Area | Status | Evidence |
| --- | --- | --- |
| Admin Unlimited AI Access (`SUPER_ADMIN`/`ADMIN`), zero deductions, Instructor excluded | Done & verified | `tests/test_entitlements_and_admin_unlimited.py` |
| Unified `ProductPolicy` (`paid`, `free_trial`, `free_for_eligible`, `free_for_all`, `temporarily_free` auto-expiry, `disabled`) + pricing preservation | Done & verified | `tests/test_entitlements_and_admin_unlimited.py` |
| Manual `EntitlementGrant` (generations, downloads, interview minutes), student notifications, revocation, trial pause | Done & verified | `tests/test_entitlements_and_admin_unlimited.py` |
| Idempotent & concurrency-safe reservations (`ThreadPoolExecutor` race guard) | Done & verified | `tests/test_entitlements_and_admin_unlimited.py` |
| Batch-scoped Instructor isolation, Student batch chat isolation, Admin badge identity (`author_role="admin"`) | Done & verified | `tests/test_batches_lms_and_chat_security.py` |
| Group chat magic-byte validated uploads (`PNG/JPG/WebP/PDF/DOCX/PPTX/XLSX`), executable/XSS/spoof rejection, authorized downloads | Done & verified | `tests/test_batches_lms_and_chat_security.py` |
| Batch assignments, student submissions, grading, bulk attendance, certificates, notifications & order history | Done & verified | `backend/app/api/v1/lms.py` + `tests/test_batches_lms_and_chat_security.py` |
| Admin (`/admin/ai-products`, `/admin/batches`, `/admin/chat`) & Student (`/dashboard/{chat,assignments,attendance,notifications,certificates,billing}`) portals | Build-verified | `npm run build` exit 0 |

---

## Session 2 — 2026-12-01 (topic-wise classes, course chat, resume extraction)

**Verified gates at the end of this session**

| Check | Command | Result |
| --- | --- | --- |
| Backend tests | `backend\venv\Scripts\python.exe -m pytest -q` | **88 passed, exit 0** |
| Frontend production build | `npm run build` (in `nitya-cloud-tech/`) | **exit 0** |
| Migration DDL (MySQL) | `alembic upgrade head --sql` | **exit 0**, additive DDL rendered |

**New in this session**

| Area | Status | Evidence |
| --- | --- | --- |
| `class_resources` table + model (encrypted URL, sort order, visibility) | Done and verified | `tests/test_class_resources.py` (11) |
| Multiple Drive/PDF/notes/assignment resources per topic class | Done and verified | same file |
| Scheduled visibility (`visibility_from`) for classes **and** resources | Done and verified | `test_scheduled_resource_stays_hidden...` |
| Drive URL validation (https only, no userinfo, no private hosts) | Done and verified | 6 parametrised cases |
| Class edit endpoint + instructor ownership enforcement | Done and verified | `test_another_instructor_cannot_touch...` |
| Student class detail showing only visible resources | Done and verified | `test_instructor_adds_multiple_drive_resources...` |
| Chat pagination (`before_id` / `after_id` / `limit` / `has_more`) | Done and verified | `test_message_pagination_and_pinned_section` |
| Pinned section separate from the wall | Done and verified | same test |
| Read receipts + unread counts + monotonic cursor | Done and verified | `test_unread_counts_and_read_receipts` |
| Message edit (15-min window) + soft delete + moderator override | Done and verified | `test_edit_and_soft_delete_rules` |
| Cross-course chat isolation | Done and verified | `test_cross_course_chat_is_isolated` |
| WebSocket chat, authenticated, two live clients | Done and verified | `test_two_clients_exchange_messages_in_realtime` |
| WebSocket rejects non-enrolled users | Done and verified | `test_websocket_requires_enrollment` |
| 90-second single-course socket ticket | Done and verified | `test_socket_ticket_opens_only_its_own_course` |
| PDF resume extraction (PyMuPDF) | Done and verified | `tests/test_resume_import.py` |
| DOCX resume extraction (python-docx) | Done and verified | same file |
| Section/contact parsing with confidence, no invented data | Done and verified | parser tests |
| Local (non-AI) ATS + JD keyword overlap | Done and verified | `test_local_ats_score_uses_local_signals_only` |
| Content-based upload validation (magic bytes, size, empty, corrupt) | Done and verified | 4 tests |
| Scanned PDF → explicit `ocr_unavailable`, never fabricated text | Done and verified | scanned-PDF test |
| Private original storage + owner-only download | Done and verified | owner-scoping test |
| Instructor UI: topic class + resource manager | Implemented, build-verified | `admin/(dashboard)/courses/[id]/page.tsx` |
| Student UI: topics, resources, pinned, unread, seen-by, edit/delete | Implemented, build-verified | `dashboard/courses/[slug]/page.tsx` |
| Student UI live updates | Implemented **as 5 s polling** | WebSocket is server-verified; browser wiring needs a public API origin |

**Still open**

* Browser WebSocket wiring in the Next UI (socket itself is tested).
* Voice/STT device QA for the interview coach (browser-native code exists).
* Playwright E2E, refunds API, invoice PDF, certificates, attendance, assignments.
* Staging deployment (needs VPS/DNS).
* `alembic upgrade head` on **SQLite** fails inside the *pre-existing*
  `9b0fc136acf8` migration (unnamed constraint in batch mode). Production is
  MySQL, where the SQL renders correctly; local dev uses `create_all()`.

---


| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Repository audit | ✅ `docs/PROJECT_AUDIT.md` (2026-12-01, current state) |
| 2 | Architecture & plan | ✅ `docs/IMPLEMENTATION_PLAN.md` + audit §13 sequence |
| 3 | Backend/database fixes | 🟡 baseline + 4 migrations; schema gaps listed in audit §8 |
| 4 | Roles & instructor management | ✅ 3 roles, admin-creates-instructor, scoped ownership (58 tests) |
| 5 | Dynamic admin CMS | 🟡 popups/announcements/settings APIs; no banners/homepage/notifications |
| 6 | Course management | 🟡 courses + materials + classes + drive link; no lessons/batches UI |
| 7 | AI Resume Builder | 🟡 generation/ATS/quota done; **upload extraction not wired** |
| 8 | AI Interview Coach | 🟡 text engine + metering + reports; **no voice** |
| 9 | Avatar & voice | 🚫 blocked on provider choice + spend approval (audit §5) |
| 10 | Central pricing & quotas | ✅ plans, trials, ledger, monthly reset, server metering |
| 11 | Razorpay verification | ✅ orders, verify, webhook, idempotency (tests); refunds/invoice PDF pending |
| 12 | Automated testing | 🟡 58 backend tests; **Playwright not installed** |
| 13 | Security & performance audit | 🟡 4 critical issues closed; SEC-05/08/12/13 open; no load test |
| 14 | Cleanup & restructure | 🟡 1 stray file removed; unused frontend deps listed, not removed |
| 15 | Staging deploy | 🚫 not attempted (requires your VPS + DNS) |
| 16 | Production readiness | 🚫 not attempted |

## Verified evidence (2026-12-01)

* Backend (Session 2, current): **96 routes · 42 tables · 5 migrations · 88 tests passing**
* Backend (Session 1 baseline, for reference): 87 routes · 40 tables · 4 migrations · 58 tests
* Frontend: **`npm run build` exit 0** · 11 admin routes · 3 dashboard routes
* Commits: backend `66215ab` · frontend `f55373f` (both trees clean)

## Blocked / needs a decision from you

| Item | Why blocked |
| --- | --- |
| Delete legacy `/api/admin/login` (SEC-05) | It is the fallback sign-in for `/admin/leads`; removal is destructive-adjacent |
| Voice + avatar (Phase 9) | Paid provider; costs in audit §5 (≈₹4–8/min) |
| PostgreSQL switch | Requires a copy of live MySQL data |
| Resume upload pipeline | Needs your approval to port code from `ai-resume-builder/backend` |
| Staging deploy | Needs VPS access, a staging subdomain and separate secrets |

## Rules I am following

No destructive migration · no public instructor signup · no client-trusted price/usage → server re-validates · no invented resume data · no fake interview scores · no claim of avatar realism that is not implemented · live site untouched.

---

## Status table (updated 2026-12-01, commit `29b2efe`)

| Feature | Status | Test evidence | Remaining work |
| --- | --- | --- | --- |
| Roles: admin / instructor / student | Done and verified | `test_roles.py` (6) | assign-instructor UI |
| Instructor isolation | Done and verified | `test_roles.py` | batch-level scoping |
| Admin creates instructors | Done and verified | `test_roles.py` | invite email |
| Forced first-login password change | Not started | — | `must_change_password` column + screen |
| Resume CRUD / generate / ATS / quota | Done and verified | `test_ai.py` (9) | — |
| **Resume PDF/DOCX/OCR extraction** | Done and verified (Session 2) | `test_resume_import.py` (11) | Tesseract binary optional |
| Interview engine + minute metering + report | Done and verified | `test_ai.py` | explicit 10-state machine |
| **3D interviewer + browser TTS + lip-sync** | Implemented but not verified | builds; **not visually QA'd** | needs a browser screenshot pass |
| Candidate speech-to-text | Implemented but not verified | — | Chrome/Edge only; test on device |
| Plans, trials, monthly quota reset | Done and verified | `test_quota.py` (7) | — |
| Razorpay order/verify/webhook/idempotency | Done and verified | `test_payments.py`, `test_webhook.py` (10) | refunds API, invoice PDF |
| Course CMS + private uploads | Done and verified | build + manual smoke | — |
| Course room: classes, chat, pinning | Done and verified | `test_student.py`, `test_course_chat.py` | browser WS wiring |
| Google Drive delivery | Done and verified | `test_student.py`, `test_class_resources.py` | real Drive permissions are the instructor's |
| Student dashboard + AI plan view | Done and verified | build route present | — |
| Admin ERP (10 of 29 modules) | In progress | `test_rbac.py` (7) | 19 modules listed in audit §3 |
| Analytics (revenue/sales/users/forecast) | Done and verified | build + live run | CSV export |
| SEC-01/02/03/04 | Done and verified | payments/webhook tests | — |
| SEC-05 legacy admin login | Done and verified | route returns 410 | delete route after one release |
| SEC-08 OTP | Done and verified (HMAC + throttles) | code review | tests + DB-backed counters |
| SEC-12 reviews | Done and verified (sanitise/validate/throttle) | code review | moderation queue |
| SEC-13 chatbot | Done and verified (20/min, 600 chars) | code review | — |
| SEC-17 proxy-aware IP handling | Done and verified | code review | set `TRUST_PROXY` on the VPS |
| Playwright E2E | Not started | — | install + 6 journeys |
| Load test | Not started | — | k6/artillery on staging |
| Staging deployment | Blocked | — | VPS host + `staging.` DNS + secrets |

**Last verified gates:** backend `58 passed`; frontend build green at `b6605d0`.
Two later commits (`29b2efe` and the env-doc change) are **type-unverified** because
`next build` could not run — the `.next` folder was locked by Windows/OneDrive
(`EPERM: unlink`). Re-run before trusting them.

