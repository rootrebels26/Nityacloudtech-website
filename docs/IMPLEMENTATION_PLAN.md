# IMPLEMENTATION_PLAN.md — Nitya CloudTech Platform

> **Status:** Phase 1 (audit) complete. **Phase 3+ is gated on decision D-1/D-2 below.**
> Nothing has been rewritten. Baseline git commit `ccabb74` protects the current website.

---

## §0 — Blocking decision: the brief's stack vs. the code that exists

The brief asks for **Vue.js 3 + Vite + Pinia + FastAPI + PostgreSQL**.
The live business runs on **Next.js 16 (React 19) + MySQL**, and the two AI products are **React + FastAPI**.

### The two honest options

**Option A — "Extend what exists" (recommended)**

| Layer | Choice |
| --- | --- |
| Website + admin UI | **Keep Next.js 16** (App Router). React 19 stays. A Vue island is optional, but not needed. |
| AI product UI | **Keep React 18/19 + Vite**, re-skinned with the site's tokens, mounted same-origin under `/ai/resume` and `/ai/interview` |
| Business API | **New FastAPI service** (`backend/`) — accounts, JWT, plans, quotas, courses, orders, payments, webhooks, analytics, admin. This part *does* follow the brief. |
| Database | **MySQL** (existing, hardened) **or PostgreSQL** — see D-2. All new tables use SQLAlchemy + Alembic either way. |
| AI providers | New FastAPI `services/ai/` abstraction with **DeepSeek** as the default provider (brief §18), keeping Groq/Gemini/OpenRouter as fallbacks |

*Impact:* zero SEO loss, zero downtime path, zero data migration risk, all new capability delivered.
*Cost:* the brief's literal "Vue 3" line item is not met — because it was never present in the codebase.

**Option B — "Literal rewrite to Vue 3 + FastAPI + PostgreSQL"**

*Impact:* every one of the ~35 public routes must be rebuilt; `layout.tsx` metadata, `sitemap.ts`, `robots.ts`, canonical/OG tags, the Google verification token, the permanent redirect and all indexing must be reproduced and re-indexed; three checkout funnels re-implemented; the two AI products re-implemented from React to Vue (roughly 90 components and 50+ resume templates).
*Cost:* weeks of work, high regression risk on a **live payment funnel**, temporary SEO collapse, and the explicit violation of *"Preserve all existing SEO URLs"*, *"Do not begin a destructive migration"* and *"Do not introduce unnecessary microservices"*.
*Benefit:* literal stack compliance.

### Recommendation

**Option A.** It satisfies the *intent* of every functional requirement in the brief (accounts, subscriptions, trials, quotas, admin ERP, course CMS, popups, webhooks, analytics, DeepSeek) while respecting *"do not blindly rebuild"* and *"preserve existing features"*. The one deviation — React instead of Vue — is a framework label, not a business capability.

### D-2 — PostgreSQL versus MySQL

The brief mandates PostgreSQL; MySQL is the live datastore and **its schema is not in this repository**, so a migration must be written blind against tables that hold real customer rows.

* **D-2a (recommended):** MySQL now + SQLAlchemy/Alembic + a dialect-neutral schema. Add PostgreSQL later behind the same models with a tested data migration.
* **D-2b:** PostgreSQL from day one — requires the live MySQL dump to migrate (must be supplied by you), otherwise existing enrollments, leads and OTP rows are orphaned.

> Both options use SQLAlchemy 2.x + Alembic so the ORM layer stays portable. `DATABASE_URL` decides the engine.

---

## §1 — Target architecture (Option A)

```
                         ┌──────────────────────────────────────────┐
  Browser ──HTTPS──►     │  Nginx (TLS, gzip, rate limit, /api proxy)│
                         └───────┬──────────────────────┬───────────┘
                                 │                      │
                    ┌────────────▼─────────┐   ┌────────▼──────────────┐
                    │ Next.js 16 (pm2)     │   │ FastAPI core (uvicorn) │
                    │ • existing website   │   │ • /api/v1/*            │
                    │ • /admin/* ERP  ─────┼──►│ • JWT + RBAC           │
                    │ • /ai/* reverse proxy│   │ • plans, quotas, usage │
                    │ • thin BFF routes    │   │ • orders, payments,    │
                    └──────────┬───────────┘   │   webhooks, invoices   │
                               │               │ • courses, popups, CMS │
                               │               │ • analytics            │
                               │               │ • services/ai/* (DeepSeek)│
                               │               └────────┬───────────────┘
                               │                        │
                     ┌─────────▼────────────────────────▼─────────┐
                     │  MySQL/PostgreSQL  •  Redis (optional)     │
                     │  uploads/ (private, X-Accel-Redirect)      │
                     └────────────────────────────────────────────┘
```

**Why a separate FastAPI service is justified (and not a "microservice"):** the brief explicitly requires FastAPI, Alembic, SQLAlchemy, DeepSeek abstraction, RBAC and quota engines. One backend process, one database, one Nginx — that is a modular monolith, not a microservice fleet. It fits comfortably in 4 GB RAM (Next.js ≈ 350 MB, uvicorn 2 workers ≈ 300 MB, MySQL ≈ 400 MB, Redis optional 30 MB).

**Non-negotiable rules for the integration:**
1. **Prices, plans, quotas and popups are database rows**, never bundle constants.
2. **No fulfilment without server-side verification** (Razorpay signature or webhook).
3. **Every quota check happens in FastAPI**, using server-recorded usage; the frontend may *display* remaining quota but never *set* it.
4. **Existing URLs, slugs and SEO metadata stay byte-identical.**
5. **Existing MySQL rows are never dropped**; legacy routes keep working until their replacement is verified.

---

## §2 — Proposed folder structure

```
nityacloud tech final web with 2 features/
├── nitya-cloud-tech/                 # existing Next.js site — PRESERVED, extended only
│   ├── src/app/                      # + /admin/* ERP, /dashboard/*, /ai/* proxy, + API BFF routes
│   ├── src/lib/api/                  # typed FastAPI client (server-side only)
│   ├── src/lib/auth/                 # cookie session helpers, RBAC guards
│   ├── src/middleware.ts             # NEW: protects /admin and /dashboard
│   └── (all existing routes untouched)
│
├── backend/                          # NEW — FastAPI core API (the brief's architecture)
│   ├── app/
│   │   ├── main.py                   # app factory, lifespan, env validation
│   │   ├── core/                     # config, security, db, deps, rate_limit, logging
│   │   ├── models/                   # SQLAlchemy 2.x models
│   │   ├── schemas/                  # Pydantic v2 models
│   │   ├── api/v1/                   # auth, users, plans, subscriptions, usage, resumes,
│   │   │                             # interviews, courses, orders, payments, webhooks,
│   │   │                             # coupons, popups, admin, analytics
│   │   ├── services/                 # billing, entitlement, quota, course, analytics, invoicing
│   │   │   └── ai/                   # base.py, deepseek.py, resume_service.py,
│   │   │                             # interview_service.py, prompt_service.py, usage_tracker.py
│   │   ├── repositories/
│   │   └── workers/                  # email, invoice, reconciliation schedulers
│   ├── alembic/versions/
│   ├── scripts/                      # create_super_admin, seed_plans, seed_courses, verify_env
│   ├── tests/                        # pytest suites
│   ├── requirements.txt  .env.example  Dockerfile  pytest.ini
│
├── ai resume builder/                # PRESERVED — integrated via FastAPI AI service
├── AI-Interview-Coach-1.O/           # PRESERVED — integrated via FastAPI AI service
├── deploy/                           # NEW — nginx.conf, systemd, docker-compose, backup.sh, logrotate
└── (these six audit/plan documents)
```

---

## §3 — Phases, deliverables and exit criteria

Legend: `[x]` done · `[ ]` pending · `[GATE]` needs sign-off first.

### Phase 1 — Existing project audit ✅ COMPLETE
*Delivered:* the six documents; git baseline `ccabb74`.
*Exit met:* every folder/file/route/API/model inventoried; security issues catalogued (SEC-01…SEC-14); no destructive change.

### Phase 2 — Architecture & database design ✅ COMPLETE (documents), `[GATE]` on D-1/D-2
*Deliverables:* target topology (§1), folder structure (§2), full schema (`DATABASE_DESIGN.md`), API contract (`API_DOCUMENTATION.md`), env matrix, migration strategy.

### Phase 3 — `[GATE]` Core skeleton: env validation, SQLAlchemy, Alembic, health, logging
*Deliverables:* `backend/` FastAPI app that boots, `/api/v1/health`, `/api/v1/health/ready`, Alembic baseline, `verify_env.py`, `.env.example`, Docker Compose (MySQL + backend).
*Exit:* `pytest tests/test_health.py` green; `alembic upgrade head` creates every table on a fresh DB.

### Phase 4 — `[GATE]` Auth & RBAC
*Deliverables:* `users`, `roles`, `permissions`, `refresh_tokens`, `admin_activity_logs`; argon2/bcrypt hashing; JWT access (15 min) + rotating refresh cookie (30 d); login rate limiting; `create_super_admin.py`; Next.js `middleware.ts` guarding `/admin` and `/dashboard`.
*Exit:* tests for login, invalid login, expired token, privilege escalation, refresh reuse detection. **SEC-03 / SEC-05 closed.**

### Phase 5 — Admin ERP shell + settings
*Deliverables:* sidebar/topbar layout, overview cards, `system_settings` with audit log, maintenance mode, branding, notifications, confirmation modals.
*Exit:* only `SUPER_ADMIN`/`ADMIN` reach it; every write lands in `admin_activity_logs`.

### Phase 6 — Course CMS + secure uploads
*Deliverables:* `course_categories`, `courses`, `course_batches`, `course_materials`; magic-byte + size validated uploads in **private** storage served through an authorised route; existing TS catalogues **seeded** so nothing is lost; public pages switched to DB reads with identical markup.
*Exit:* existing URLs render identically from DB; a private PDF returns 403 without entitlement.

### Phase 7 — Razorpay hardening: orders, verification, webhooks, idempotency
*Deliverables:* `orders`, `order_items`, `payments`, `refunds`, `invoices`, `enrollments`; server-side price computation; `POST /api/v1/orders`; `POST /api/v1/payments/verify` (HMAC); `POST /api/v1/webhooks/razorpay` (raw-body signature + idempotency table); legacy `/api/save_payment` re-pointed to the verified flow keeping its response shape.
*Exit:* **SEC-01, SEC-02, SEC-06 closed**; duplicate webhook replay leaves exactly one enrollment; tampered amount rejected.

### Phase 8 — Plans, trials, subscriptions, quota engine
*Deliverables:* `products`, `subscription_plans`, `plan_features`, `subscriptions`, `trials`, `usage_records`; monthly reset job (Asia/Kolkata); entitlement resolver; admin plan CRUD; public pricing endpoint.
*Exit:* quota deducts atomically; monthly rollover preserves history; expired subscription blocks entitlement; frontend prices come from the DB.

### Phase 9 — AI Resume Builder integration
*Deliverables:* resume CRUD + ownership, PDF/DOCX upload, draft save/duplicate/delete, template catalogue in DB, quota-aware AI actions, preview↔PDF parity tests, DOCX export.
*Exit:* a user cannot read another user's resume; one generation decrements quota exactly once.

### Phase 10 — AI Interview Coach integration
*Deliverables:* session lifecycle, **minute metering**, follow-ups, evaluation, report, history, remaining-quota display, upgrade path on exhaustion.
*Exit:* minute accounting is server-authoritative; exceeding quota returns 402 with remaining quota.

### Phase 11 — Business analytics dashboard
*Deliverables:* revenue (gross/net/today/week/month/year), refunds, pending, course-wise & product-wise sales, AOV, conversion, registered vs guest vs paying users, forecasts **clearly labelled as forecasts**, CSV export, date filters, charts.
*Exit:* every number traceable to SQL; no invented data.

### Phase 12 — Dynamic content: popups, announcements, homepage CMS
*Deliverables:* `popups`, `announcements`, `promotions`; scheduling window, priority, audience, frequency cap, no expired display.
*Exit:* toggling a popup in admin changes the site with no redeploy.

### Phase 13 — Security audit & hardening
*Deliverables:* security headers/CSP, CORS allow-list, throttle table, error sanitisation (**SEC-09**), remove `/api/test-pdf` (**SEC-11**), review moderation (**SEC-12**), chatbot throttling (**SEC-13**), OTP hashing + attempt limits (**SEC-08**), entitlement on video (**SEC-04**), secret rotation checklist, dependency prune.
*Exit:* OWASP top-10 checklist signed off; no secret in source or bundle.

### Phase 14 — Automated tests
*Deliverables:* pytest for auth/RBAC, quota & reset, payments & webhooks (mocked — never real money), courses & uploads, AI (mocked providers), analytics; Vitest/Playwright smoke tests for the top 8 journeys.
*Exit:* `pytest` + smoke suite green; CI workflow committed.

### Phase 15 — Local end-to-end verification
*Deliverables:* documented one-command setup, seed data, evidence for every major journey, `README.md`.
*Exit:* frontend and backend reachable, `/docs` live, every flow wired.

### Phase 16 — Hostinger VPS (4 GB) production preparation
*Deliverables:* `deploy/` with `nginx.conf`, systemd units, docker-compose, `backup.sh` + cron, logrotate, health checks, memory tuning (uvicorn workers=2, tuned DB connections), Let's Encrypt, firewall, secret provisioning checklist.

---

## §4 — Risk gates (stop and ask)

| Gate | Trigger |
| --- | --- |
| G1 | Before changing the live payment funnel (Phase 7 touches three checkout pages) |
| G2 | Before any schema change touching `recorded_registration`, `contact`, `chatbot_leads`, `metastudent_leads`, `testimonials`, `coupons` |
| G3 | Before switching public course pages from TS constants to DB (Phase 6) |
| G4 | Before removing `/api/test-pdf`, `coupouncode.txt`, or any legacy endpoint |
| G5 | Before the first production deployment (needs real `.env` values and DNS) |

---

## §5 — Definition of done (mapped to brief §27)

All 21 acceptance criteria map to a phase above. Under Option A, criterion 20 ("runs locally") and the functional criteria are fully achievable; the only criterion met in *spirit* rather than *letter* is "Vue.js 3", because the existing indexed, revenue-generating frontend is React/Next.js.

**Next action: approval on D-1 (framework) and D-2 (database) to begin Phase 3.**

---

## §6 — Progress log

**Decision record:** D-1 = **Option A** (extend Next.js, React stays). D-2 = **Option A + MySQL**.
Approved by the project owner. Everything below respects that decision.

### 2026-11-29 — Phase 2 complete, Phase 3 & 4 complete, Phase 7 partial, Phase 8 partial

**Delivered and verified**

| Item | Evidence |
| --- | --- |
| `backend/` FastAPI core boots | `uvicorn app.main:app` / `TestClient` import OK |
| Configuration validation with fail-fast production rules | `app/core/config.py::required_problems()` |
| 35-table SQLAlchemy schema + Alembic baseline | `alembic upgrade head` → 36 tables incl. `alembic_version` |
| Auth: bcrypt, JWT access, rotating refresh, reuse detection, DB-backed throttling | `tests/test_auth.py` (9 tests) |
| RBAC: role + permission guards, audit logging | `tests/test_rbac.py` (7 tests) |
| Quota engine: entitlement resolution, atomic consumption, append-only ledger, non-destructive monthly reset | `tests/test_quota.py` (7 tests) |
| Plans, trials, one-trial-per-product enforcement | quota tests + `POST /me/trial` |
| Orders with **server-side pricing** | `tests/test_payments.py` |
| Razorpay signature verification + exactly-once fulfilment | payments tests |
| Razorpay webhook HMAC + duplicate suppression | `tests/test_webhook.py` (3 tests) |
| Encrypted WhatsApp link delivery to verified buyers only | payments tests |
| Admin overview, plan CRUD, orders, enrollments, settings, activity | `tests/test_rbac.py` |
| Public DB-driven plans/courses/popups with no secret leakage | live smoke run |

**Test total: 38 passing** (`cd backend; .\venv\Scripts\python -m pytest -q`).

**Live smoke run against the seeded dev database (real data, not mocks)**

```
plans:   [('resume-starter', 100.0), ('interview-starter', 499.0), ('career-pro', 549.0)]
courses: [('live','microsoft-fabric-data-engineer',20000.0), ('recorded','microsoft-fabric',8000.0),
          ('recorded','powerbi',7000.0), ('recorded','sql',5999.0)]
whatsapp leaked in public payload: False
login:   200 SUPER_ADMIN
overview 200  counts.courses=4
usage:   {'RESUME_BUILDER': 'inactive', 'INTERVIEW_COACH': 'inactive'}
```

**Two real bugs found and fixed during implementation**

1. A trial subscription was granting **full plan limits** instead of trial
   quotas (`active_subscription` now excludes `source='trial'`).
2. JWT `exp` used `datetime.utcnow()`, which drifted from the real epoch on the
   build machine; switched to `datetime.now(timezone.utc)`.

**Deviations recorded**

* SQLAlchemy is used **synchronously** with `pymysql`. Sync FastAPI endpoints run
  in a thread pool, which is the lower-risk choice on a 4 GB VPS and avoids
  compiled async drivers on Windows. `DATABASE_URL` still decides the dialect.
* `courses.slug` is unique **per (type, slug)** because the legacy data reuses
  `microsoft-fabric` for a recorded course *and* a workshop.
* Only prices readable from the existing source were seeded; the remaining
  slugs are listed by `scripts/seed_courses.py` and need confirmation.

**Still open in the affected phases**

* Phase 3/4: password-reset email (needs SMTP wiring), Next.js `middleware.ts`
  guard (lands with the admin UI in Phase 5).
* Phase 6: course/material upload + private streaming; DB-driven public pages.
* Phase 7: invoice PDF, refunds API, email delivery, legacy `/api/save_payment`
  re-pointing, zero-price workshop path.
* Phase 8: monthly close job + `daily_metrics` snapshot.
* Phases 5, 9–16: not started (admin UI, AI services, analytics, popups UI,
  hardening pass, Playwright, VPS artefacts).

### 2026-11-29 (session 2) — Phases 5, 6, 9, 10, 11, 12, 13, 16 advanced

**Backend (`backend/`, commit `0ae49d8`) — 47 tests passing**

| Area | Delivered |
| --- | --- |
| Phase 9 | `ResumeDocument` model, quota-metered `/resumes` CRUD + generate/optimize/ATS, ownership isolation |
| Phase 10 | `InterviewSession`/`InterviewTurn`, minute metering billed from wall-clock time, `/interviews` start/answer/finish/report/history |
| AI layer | `services/ai/{base,deepseek,prompt_service,resume_service,interview_service}` — provider-agnostic, retries, timeouts, defensive JSON parsing, no secrets in logs |
| Phase 6 | Course CMS (`/admin/courses` CRUD/archive), magic-byte validated uploads, private streaming download guarded by entitlement |
| Phase 12 | Popups, announcements and coupons admin CRUD |
| Phase 11 | `/admin/analytics/{revenue,sales,users,forecast}` — forecast returned under its own key with a disclaimer |
| Schema | Alembic revision `4b2d88ac18b7` adds the 3 AI tables; fresh DB → **39 tables** |

**Frontend (`nitya-cloud-tech/`, commit `150f86c`) — `npm run build` exit 0**

| Area | Delivered |
| --- | --- |
| Phase 5 | `/admin` ERP: sidebar shell, overview, orders, enrollments, plans, courses, popups, analytics, settings (9 routes compiled) |
| Auth | `/api/admin/session` (login → HMAC-signed httpOnly cookie), `/api/admin/proxy/[...path]` pass-through, `middleware.ts` gate, server-side layout guard |
| SEC-01 | `save_payment` now requires and verifies the Razorpay HMAC, is idempotent per payment id, and refuses duplicates |
| SEC-02 | `create_order` prices from the server catalogue + server-side coupon table; the client amount is ignored |
| SEC-04 | `video_access` requires `paymentStatus = 'paid'` |
| SEC-07 | WhatsApp/Zoom links resolved server-side; the browser no longer supplies them |
| SEC-03 | Forgeable `nitya_admin_auth=true` check replaced with the signed session |
| SEC-10/11 | Security headers + `poweredByHeader: false`; `/api/test-pdf` returns 404 in production |
| Phase 16 | Dockerfile, docker-compose, `deploy/{nginx.conf,nct-api.service,backup.sh}`, root README, folder-rename script |

**Checkouts updated** to the verified flow: recorded, live-program apply, and workshop register now send `courseSlug`/`courseType`(+coupon), pass `razorpay_signature`, and surface a real error instead of silently redirecting when fulfilment fails.

**Known gaps after this session**

* Voice interview (speech-to-text) is not wired to the API yet.
* Resume PDF/DOCX export still happens client-side in the AI app; server-side parity tests are pending.
* `/admin/leads` (chatbot CRM) keeps its MySQL query but now sits behind the signed session.
* No Playwright suite yet; backend coverage is pytest-only.
* Course catalogue prices for the remaining programs still need confirmation before the public pages switch to DB reads.


