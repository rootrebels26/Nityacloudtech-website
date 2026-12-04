# PROJECT AUDIT — Nitya CloudTech AI EdTech Platform

**Audit date:** 2026-12-01 · **Scope:** every folder in the repository
**Method:** import introspection (**87** routes, **40** tables), migration count, test collection, source review of each module, cross-check against the brief.

**Legend:** ✅ implemented & tested · ⚠️ implemented, needs hardening · 🟡 partial · 🚫 not implemented

---

## 0. Stack reality vs. the brief

| Brief says | Repository actually is | Consequence |
| --- | --- | --- |
| `frontend/` folder | **`nitya-cloud-tech/`** (Next.js 16, React 19) | Rename script provided (`scripts/rename-folders.ps1`); a live folder lock blocked the rename. No code depends on the folder name. |
| PostgreSQL | **MySQL** (live data) + SQLAlchemy 2.x + Alembic | Models are dialect-neutral; `DATABASE_URL` decides the engine. **Switching to PostgreSQL = new URL + `alembic upgrade head` + a one-time data copy.** Not done — needs your approval, it touches live rows. |
| `api/v1/{admin,instructor,student}/` packages | flat `admin.py`, `admin_courses.py`, `admin_content.py`, `student.py` | Functionally equivalent; a folder split is cosmetic churn. |
| 29-item admin nav | 10 admin screens live | See §3. |

Nothing was re-architected blindly: the existing website, its SEO, its Razorpay flow and its data model are preserved.

---

## 1. What exists today (verified)

| Layer | Numbers | Notes |
| --- | --- | --- |
| FastAPI routes | **87** | health, public, auth, me, resumes, interviews, orders, payments, webhooks, courses, admin/* |
| DB tables | **40** | identity, billing, catalog, commerce, content, room, AI |
| Alembic migrations | **4** | baseline → AI tables → course room/drive link → instructor ownership |
| Backend tests | **58 passing** | 9 files, `pytest -q` |
| Frontend build | **exit 0** | 40+ routes incl. 11 admin + 3 dashboard pages |

---

## 2. Roles

| Role | Status | Evidence |
| --- | --- | --- |
| **ADMIN** (+ SUPER_ADMIN) | ✅ | ERP access, permission codes, audit log |
| **INSTRUCTOR** | ✅ role, ⚠️ onboarding | no public signup; admin creates via `POST /admin/users`; scoped to own courses (`_manageable()`) |
| **STUDENT** (USER) | ✅ | self-registration, `/dashboard`, course room, AI quotas |
| STAFF | ⚠️ legacy | row still seeded, no UI — recommend retiring |

**Gap:** the brief requires *temporary password → forced change on first login*. The password is hashed, but there is **no `must_change_password` flag or screen**. 🚫
**Gap:** "assign an existing instructor to a course / transfer ownership" is not exposed — `instructor_user_id` is the creator. 🟡

---

## 3. Admin ERP — requested vs. delivered

| # | Module | Status |
| --- | --- | --- |
| 1 | Overview | ✅ revenue, orders, subscriptions, recent activity |
| 2 | Students | 🟡 People list with filter; no per-student drill-down |
| 3 | Instructors | ✅ create / list / disable / change role |
| 4 | Courses | ✅ CRUD, publish/archive, drive link |
| 5 | Course Categories | 🚫 table exists, no API/UI |
| 6 | Course Batches | 🚫 table exists, no API/UI |
| 7 | Lessons / Modules | 🚫 not modelled |
| 8 | Video management | 🚫 deliberately dropped (no LMS — Drive link instead) |
| 9 | Enrollments | ✅ read-only list |
| 10–12 | Assignments / Attendance / Certificates | 🚫 |
| 13 | Orders | ✅ list + status filter |
| 14 | Payments | 🟡 visible through orders |
| 15 | Coupons | ✅ CRUD API, **no admin UI** |
| 16–17 | AI product controls | 🟡 plans + quotas editable; no per-feature toggles |
| 18 | Product pricing | ✅ `subscription_plans` + promo price |
| 19 | Subscriptions | 🟡 visible in analytics; no grant/revoke UI |
| 20 | Usage | 🟡 `/me/usage`; no admin usage screen |
| 21 | Website CMS | 🚫 (settings key/value only) |
| 22 | Banners | 🚫 |
| 23 | Announcements | ✅ API + public endpoint, no admin UI |
| 24 | Upcoming courses | 🟡 `start_date` + forecast only |
| 25 | Notifications | 🚫 |
| 26 | Analytics | ✅ revenue, sales, users, forecast |
| 27 | Reports / CSV export | 🚫 |
| 28 | Settings | ✅ key/value editor + audit |
| 29 | Security & audit logs | ✅ API (`GET /admin/activity`), no UI page |

---

## 4. AI Resume Builder

| Capability | Status |
| --- | --- |
| Resume CRUD, duplicate, delete, ownership isolation | ✅ tested |
| Generate / optimize summary & bullets / ATS + JD match | ✅ quota-gated, tested |
| DeepSeek provider abstraction, retries, timeouts, defensive JSON | ✅ `services/ai/*` |
| **PDF / DOCX / OCR upload + extraction pipeline** | 🚫 **not wired into this API** |
| Section detection, confidence scores, correction UI | 🚫 |
| Versioning | ⚠️ duplicate only, no history |
| Server-side PDF/DOCX export | 🚫 |

> A mature extraction engine already exists in `ai-resume-builder/backend` (PyMuPDF, python-docx, OCR, `ats_service`, `section_heuristic`) but is **not connected**. Porting it into `backend/app/services/resume/` is the highest-value next step for this product.

---

## 5. AI Interview Coach

| Capability | Status |
| --- | --- |
| Session lifecycle, per-answer evaluation, follow-ups, report | ✅ tested |
| Server-side minute metering (wall-clock, capped, idempotent) | ✅ tested |
| Quota stops a session mid-interview | ✅ tested |
| Personalised questions from resume + JD | 🟡 role/company/level/JD yes; **no resume profile input** |
| Explicit 10-state conversation machine | 🟡 implicit (status + turns) |
| Voice / STT / TTS / WebSocket | 🚫 |
| Audio-driven lip-sync avatar | 🚫 |

### Avatar: what is and is not possible (cost stated up front)

| Option | Realism | Cost | Verdict |
| --- | --- | --- | --- |
| CSS/Canvas mouth animation | low — visibly a cartoon | ₹0 | Honest fallback only, **not** what the brief demands |
| Audio-driven WebGL 3D head | medium — robotic | ₹0 + dev time | No real face |
| **HeyGen Streaming Avatar** | high, real lip-sync | **$0.05–0.10/min** (~₹4–8/min) | Fastest route; 60 min/day ≈ ₹7k–15k/mo |
| **D-ID / Tavus Realtime** | high | $0.02–0.30/min tiered | Tavus strongest for conversation |
| Local SadTalker/Wav2Lip on the VPS | medium-high | ₹0 licence, **needs GPU** | Not viable on 4 GB CPU-only |

**Recommendation:** ship text + browser TTS now, abstract the avatar behind `AvatarProvider`, plug in a paid streaming avatar after you approve the spend. That is the only honest way to satisfy "must still work if the provider is unavailable".

---

## 6. Pricing, quotas, payments

| Capability | Status |
| --- | --- |
| DB-driven plans, promo price, trial config, admin CRUD | ✅ |
| Resume quota / interview minutes, atomic use, ledger, monthly reset | ✅ tested |
| Trial limited to one per product | ✅ tested |
| Server-side price + server-side coupons | ✅ tested |
| Razorpay signature verification, idempotent fulfilment | ✅ tested |
| Webhook raw-body HMAC, duplicate suppression | ✅ tested |
| Subscription activation only after verified payment | ✅ |
| **Refunds API** | 🚫 model only |
| **Invoice PDF** | 🚫 row only |
| Per-feature entitlements (ATS runs, downloads, voice, avatar) | 🟡 resumes + minutes only |

---

## 7. Security — open items (carried from the baseline audit)

| ID | Severity | Status |
| --- | --- | --- |
| SEC-01 payment bypass | **Critical** | ✅ **fixed** — HMAC required, duplicates rejected, tested |
| SEC-02 client-set price | **Critical** | ✅ **fixed** — server catalogue + server coupons, tested |
| SEC-03 forgeable admin cookie | **Critical** | ✅ **fixed** — signed session, API re-checks the JWT |
| SEC-04 paid video without payment | **Critical** | ✅ **fixed** — requires `paymentStatus='paid'` |
| SEC-05 plaintext admin password | High | 🚫 **still live** — legacy `/api/admin/login` + `/api/admin/logout`. Recommend deleting (needs your OK). |
| SEC-06 no webhooks | High | ✅ fixed on FastAPI; legacy Next path is now the only unverified one |
| SEC-07 WhatsApp link from browser | High | ✅ fixed — server-resolved, encrypted at rest |
| SEC-08 OTP plaintext + no throttle | High | 🚫 open in legacy `recorded/*` routes |
| SEC-12 review spam | Medium | 🚫 `save_reviews` unmoderated |
| SEC-13 chatbot cost abuse | Medium | 🚫 `/api/chatbot-ai` unthrottled |
| SEC-15 (new) | Medium | Uploads are magic-byte validated but **not virus-scanned**; no per-user upload quota |
| SEC-16 (new) | Low | No CSRF token (mitigated by `sameSite=lax` + cookie-only API) |

Secrets: none in source; `.env.example` holds placeholders; Razorpay secret stays server-side; no key found in `.next/static`. ✅

---

## 8. Database issues

* 40 tables, `Integer` PKs (adequate here). Missing versus the brief: lessons/modules, assignments, submissions, attendance, certificates, banners, homepage_sections, notifications, password_reset_tokens, resume_versions, resume_extractions.
* Legacy MySQL tables (`recorded_registration`, `contact`, `chatbot_leads`, `metastudent_leads`, `testimonials`, `coupons`, `recorded_access_otps`, `workshop_registrations`) are **untouched** — no destructive migration was run.
* No table is duplicated across the two systems; the new schema is additive.
* **Gap:** `courses.recording_drive_link_enc` is encrypted with a key derived from `SECRET_KEY`; rotating that secret needs a re-encryption script (not written yet).

---

## 9. API issues

* 87 routes; `/api/v1` on the new surface, legacy Next routes unversioned by design.
* Consistent error envelope on FastAPI (`{error:{code,message,details}}`); legacy Next routes return ad-hoc shapes — to be retired.
* `/me` is intentionally shared by `me.py` and `student.py` (no path collision) — documented, not a bug.
* **No `/pricing` page exists**, yet `/me/usage` returns `upgrade_url: "/pricing"` → dead link. 🟡

---

## 10. Performance

| Concern | State |
| --- | --- |
| VPS fit (4 GB) | 2 uvicorn workers + 1 Next process; budgeted, **not load-tested** |
| Pool | `pool_size=5, max_overflow=5, recycle=1800` |
| Indexes | present on `user_id`, `period_key`, `status`, `course_id` |
| AI latency | 45 s timeout, 2 retries, exponential backoff — **no measured p95** |
| N+1 | avoided with `selectin` / joined relationships |
| Pagination | `limit` only, no cursor paging |
| **No load test** — "50–100 concurrent interviews" cannot be verified and must not be assumed |

---

## 11. Deployment

| Artefact | Status |
| --- | --- |
| `backend/Dockerfile`, `docker-compose.yml` | ✅ written, **never exercised** |
| `deploy/nginx.conf`, `deploy/nct-api.service`, `deploy/backup.sh` | ✅ written, **not run on the VPS** |
| Staging environment | 🚫 |
| HTTPS / DNS | 🚫 untouched (your instruction: do not disturb the live site) |
| Rollback | 🟡 documented, not rehearsed |

---

## 12. Tests

58 backend tests: auth, RBAC, roles/ownership, quota, payments, webhooks, AI, student access. `npm run build` is the only frontend gate. **Playwright: not installed.**
Already asserted: student→admin 403, instructor→other course 403, unverified payment grants nothing, duplicate webhook ignored, quota cannot be exceeded.

---

## 13. Recommended sequence (dependency-ordered)

1. **Close SEC-05 / 08 / 12 / 13** — delete legacy admin login, hash + throttle OTP, moderate reviews, throttle chatbot. No schema change.
2. **Resume upload pipeline** — port the existing extractor, `POST /resumes/upload`, confidence + correction UI. Unlocks the product already advertised.
3. **Instructor onboarding** — `must_change_password`, first-login change screen, assign-instructor dropdown.
4. **Admin UI for APIs that already exist** — coupons, announcements, audit log, usage, payments. Pure frontend, zero risk.
5. **Course depth** — categories, batches, lessons, assignments, attendance, certificates (additive migrations).
6. **CMS** — banners, homepage sections, upcoming courses, notifications (reuse the `popups` pattern).
7. **Interview voice** (STT/TTS + WebSocket), then the avatar behind an interface — needs your spend approval.
8. **Refunds + invoice PDF**, then CSV reports.
9. **Playwright suite, load test, staging deploy, then production.**

Steps 1–4 are safe today. Steps 5–6 are additive migrations. Step 7 costs money. Nothing listed is destructive.
