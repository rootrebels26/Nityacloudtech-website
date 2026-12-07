# PRODUCTION READINESS — Nitya CloudTech

State: local/staging-ready **without any provider credentials**. Production still needs secrets,
infrastructure and an explicit go-ahead.

## 1. Ready today, no API keys required

| Area | Evidence |
|---|---|
| Public site (home, courses, discovery, detail, pricing, contact pages) | 200 in dev; build exit 0 |
| Student registration + login + session + role landing | signup 201 → dashboard 200; admin 200 |
| Admin ERP (business dashboard, instructors, courses/categories/syllabus, orders/refunds, coupons, plans, targeted announcements, interview templates, audit logs) | 200 with a real session; ERP suite verified |
| Instructor & batch console (own courses/batches, roster, grading, attendance, chat) | 403 batch isolation verified |
| Topic classes & batch group chat (pins, receipts, magic-byte private uploads) | 11+ backend tests |
| Admin Unlimited AI Access, Free Modes, Trial Controls, Student Grants & Concurrency | verified in `tests/test_entitlements_and_admin_unlimited.py` |
| Resume **local** pipeline: PDF/DOCX parsing, section confidence, ATS estimate, private storage, delete | 11 tests; no quota consumed |
| Quotas, plans, trials, monthly reset | tests |
| Theme light/dark/system across product pages + public surfaces | persisted, no flash |

## 2. Ready once credentials are added (no code change)

| Feature | Key(s) | Behaviour today without it |
|---|---|---|
| AI resume generation / optimisation | `DEEPSEEK_API_KEY` (`DEEPSEEK_MODEL`, `DEEPSEEK_BASE_URL`) | 503 + "AI generation is not configured" banner; local features unaffected |
| AI interview evaluation | same | session runs, evaluation returns 503; no score is invented |
| Checkout + verification | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | order/payment endpoints refuse; no order becomes paid |
| Webhook fulfilment | `RAZORPAY_WEBHOOK_SECRET` | webhooks rejected unless signed |
| Email (OTP, receipts) | `SMTP_HOST/PORT/USER/PASSWORD` or `EMAIL_USER/EMAIL_PASS` | delivery skipped, flow continues |
| Legacy chatbot | `GEMINI_API_KEY` | chatbot degrades |
| Legacy video gate | `VDOCIPHER_API_SECRET` | optional; Drive delivery is the supported path |

## 3. Ready once infrastructure is configured

- Staging subdomains `staging.` / `api-staging.`, separate MySQL schema, separate secrets,
  Nginx blocks, TLS, backups (`deploy/`).
- `ADMIN_SESSION_SECRET` (≥24 chars) is **mandatory** for the Next session cookies; without it
  `/api/session` and `/api/admin/session` return 500 (dev value is in git-ignored `.env.local`).

## 4. Remaining external / future gaps (do not overclaim)

Downloadable invoice PDF generation · live browser Playwright E2E suite · real production deployment (needs MySQL + Razorpay + DeepSeek + SMTP secrets).

## 5. Startup (local)

```powershell
# backend
cd backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000

# frontend (needs .env.local: BACKEND_URL + ADMIN_SESSION_SECRET)
cd nitya-cloud-tech
npm run dev
```

Migrations: production/staging use `alembic upgrade head` against MySQL (additive, rollback
provided). Local dev uses `create_all()`; a stale SQLite file can be repaired with
`python scripts\sync_dev_sqlite_schema.py` (adds missing columns/tables only).

## 6. Verification gates

```
backend  : .\venv\Scripts\python.exe -m pytest -q        → 120 passed, exit 0
           .\venv\Scripts\alembic.exe heads              → e2b7c9a1d405 (head)
frontend : .\node_modules\.bin\tsc.cmd --noEmit          → exit 0
           npm test                                      → 5 passed, exit 0
           npm run lint                                  → 0 errors, 21 warnings, exit 0
           npm run build                                 → exit 0
```
`next build` must run with the dev server stopped on Windows/OneDrive, otherwise
`EPERM: unlink .next/...` is reported; deleting `.next` and rebuilding resolves it.

## 7. Go-live checklist (needs your action)

1. Generate `SECRET_KEY`, `ADMIN_SESSION_SECRET`, `OTP_SECRET` for the target environment.
2. Provide Razorpay live keys + webhook secret (never in the frontend bundle).
3. Point `ALLOWED_ORIGINS` and `BACKEND_URL` at the real hosts; set `TRUST_PROXY=1` behind Nginx.
4. Run `alembic upgrade head` on the staging database copy; verify backups first.
5. Approve staging deployment; production only after staging verification.
