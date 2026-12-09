# FUNCTIONALITY AUDIT — Nitya CloudTech

**Method:** live HTTP against the running stack (FastAPI `127.0.0.1:8000`, Next `localhost:3000`),
`pytest`, `tsc --noEmit`, `next build`, and source review. No feature is marked PASS just because a
route exists.

Legend: **PASS** implemented + exercised · **PARTIAL** works with limits · **BLOCKED** needs
external credentials/infra · **NOT IMPLEMENTED** absent.

## Public website

| Feature | Route / API | Result | Evidence / limit |
|---|---|---|---|
| Homepage | `/` | PASS | 200; new headline, AI section, FAQ, theme script |
| Navbar | component | PASS | Home · Training Programs · Consulting ▼ · Hire Talent · Success Stories · About · Contact · Theme · Login · Register; no AI links |
| Announcement strip | `/` | PARTIAL | static copy; CMS announcements API exists but the strip is not wired |
| Course discovery | `/courses` → `/public/courses` | PASS | 200; real titles + search/filter/sort/load-more + empty/error states |
| Course detail | `/courses/[slug]` → `/public/courses/{slug}` | PASS | 200; real fee, expandable modules, honest fallback when no curriculum |
| Consulting dropdown | `/consulting`, `/services`, `/consulting/website-development` | PASS | links resolve, hover + keyboard |
| Hire Talent / Stories / About / Contact | `/hire-talent`, `/proof`, `/about`, `/contact` | PASS | pre-existing pages |
| Theme toggle | provider | PASS | light/dark/system, persisted, no flash |
| Footer links | `/privacy-policy`, `/terms` | PASS | resolve |

## Authentication

| Feature | Result | Evidence / limit |
|---|---|---|
| Student registration | PASS | `/signup` → `/api/auth/register` → **201**, then `/dashboard` **200** |
| Duplicate email | PASS | backend 4xx surfaced in the form |
| Login | PASS | `/login` → `/api/session` 200 |
| Role-based landing | PASS (new) | students → `/dashboard`; ADMIN/SUPER_ADMIN/INSTRUCTOR → `/admin`; explicit `?next=` respected |
| Logout / session expiry | PASS | session DELETE; expired cookie → redirect |
| Forgot / reset password | NOT IMPLEMENTED | no backend endpoint; no fake OTP created |
| Public admin/instructor signup | PASS (absent) | no route; backend assigns USER only |
| Unauthorised access | PASS | `/dashboard`, `/admin` redirect without session |

## Student portal

| Feature | Result | Evidence / limit |
|---|---|---|
| Dashboard | PASS | live enrollments + usage, skeletons, empty/error states |
| Explore / My courses | PASS | `/courses` + dashboard list |
| Course room (topics, resources, chat) | PASS | visibility-filtered resources, authorised payload |
| Read receipts / unread | PASS | backend tests |
| Resume Builder | PASS local / BLOCKED generation | upload, PDF/DOCX parse, ATS estimate, delete, download; banner explains missing key |
| Interview Coach | PASS local / PASS with key | multi-turn conversational probes (`/converse`), structured hints (`/hint`), minute metering & deep 6-factor report verified (`test_conversational_interview.py`) |
| Billing & usage | PASS | `/dashboard/billing` displays plans, trials, grants, downloads, ledger, orders & Admin Unlimited banner |
| Notifications, Certificates, Assignments, Attendance, Batch Chat | PASS | `/dashboard/{notifications,certificates,assignments,attendance,chat}` backed by `lms.py` & `chat_rooms.py` |

## Admin portal

| Feature | Result |
|---|---|
| Login, overview, users, instructors, courses/categories/syllabus, orders/refunds, coupons, plans, popups/announcements, settings, analytics, enrollments, interview-templates, audit-logs | PASS (`admin_erp.py` + `admin*.py`; FastAPI re-checks role) |
| Course detail + syllabus PDF + class/resource manager | PASS |
| Admin AI Resume Builder (`/admin/ai-resume-builder`) & Interview Coach (`/admin/ai-interview-coach`) | PASS (exact student components with Admin Unlimited entitlement) |
| Batches, assignments, attendance, refunds API, coupons CRUD + analytics, targeted announcements | PASS (`test_batches_lms_and_chat_security.py`, `test_admin_erp_control_center.py`) |
| Standalone downloadable invoice PDF export | NOT IMPLEMENTED (order history JSON + payment records live; invoice PDF endpoint not yet added) |

## Instructor portal

| Feature | Result |
|---|---|
| Instructor login → reduced Teaching nav | PASS |
| Own courses/batches/classes/resources only (403 otherwise) | PASS |
| Batch group chat + pinned announcements + private attachments | PASS |
| Batches, student roster, assignments, grading, attendance | PASS (`/admin/batches` & `/lms/*`, verified by pytest & Next build) |

## Chat & classes

| Feature | Result |
|---|---|
| Send/history/pagination (`before_id`,`after_id`,`limit`,`has_more`) | PASS |
| Pinned announcements & links (`pinned[]`) | PASS |
| WebSocket with two live clients | PASS (pytest) |
| Polling fallback (5 s) | PASS |
| Multiple Drive resources per class + visibility scheduling | PASS (11 tests) |
| Drive privacy claim | HONEST — UI says sharing stays with the instructor |

## AI products

| Feature | Result |
|---|---|
| Resume page loads with no key | PASS — local extraction works, `AiStatusNotice` explains generation is off |
| Interview page loads with no key | PASS — page renders; AI calls return 503 |
| No fake AI output / ATS / interview score | PASS — 503 path tested; ATS labelled rule-based |
| Homepage demos | PARTIAL — distinct labelled previews, not full scripted animation |

## Payments

| Feature | Result |
|---|---|
| Order, signature verify, webhook, idempotency | PASS (`test_payments`, `test_webhook`) |
| 100%-coupon free checkout (`complete-free`), Admin refunds & enrollment revocation | PASS (`test_admin_erp_control_center.py`) |
| No-key behaviour | PASS — unsigned requests refused, nothing marked paid |
| Invoice PDF generation | NOT IMPLEMENTED |

## Verification at time of latest update

```
backend : pytest -q        → 123 passed, exit 0
          alembic heads    → f9c3b7a1e502 (head)
frontend: tsc --noEmit     → exit 0
          npm test         → 5 passed, exit 0
          npm run lint     → 0 errors, 21 warnings, exit 0
          npm run build    → exit 0 (compiled cleanly with Turbopack)
```
