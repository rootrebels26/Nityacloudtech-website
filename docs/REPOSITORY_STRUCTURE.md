# REPOSITORY STRUCTURE — Nitya CloudTech

Inspection date: current session. Nothing was moved or merged; this document records the real
boundaries before any future restructure.

## 1. Boundaries

| Path | Type | Git | Role |
|---|---|---|---|
| `backend/` | FastAPI + SQLAlchemy 2 + Alembic | own repo (`master`) | the only business API (123 tests) |
| `nitya-cloud-tech/` | Next.js 16 / React 19 / TS | own repo (`master`) | public site + admin + student UI |
| `docs/` | documentation | not a repo | audits, plans, this file |
| `deploy/` | nginx, systemd unit, backup script | not a repo | staging/production artefacts |
| `scripts/` | helper scripts | not a repo | e.g. folder rename |
| `logs/` | local runtime logs | not a repo | dev only |

> **Removed on request:** the two standalone apps `ai resume builder/` and
> `AI-Interview-Coach-1.O/` were deleted. Neither is imported by the running product
> (the only matches are the feature *label* "AI Resume Builder"). Their history is in
> GitHub (`rootrebels26/Ai-resume-builder`, `rootrebels26/AI-Interview-Coach-1.O`,
> `rootrebels26/AI-Interview-feature`) and in local git bundles at
> `../_backups/*.bundle` (plus the untracked `.kilo/` folder as a zip). Restore with
> `git clone <bundle>` if ever needed.

Root is **not** a git repository, by design.

## 2. Backend layout (actual)

```
backend/
  app/
    api/v1/      admin.py admin_content.py admin_courses.py admin_entitlements.py
                 admin_erp.py admin_testing.py analytics.py auth.py chat_rooms.py
                 chat_ws.py checkout.py health.py interviews.py lms.py me.py
                 public.py resume_studio.py resumes.py student.py
    core/        config.py db.py deps.py errors.py security.py
    models/      ai.py billing.py catalog.py commerce.py content.py entitlement.py
                 identity.py lms.py room.py
    services/    batch_access.py billing.py chat_service.py course_access.py
                 course_resources.py entitlement_service.py periods.py quota.py
      ai/        base.py cache_service.py conversation_service.py deepseek.py
                 dialogue_guards.py interview_service.py prompt_service.py
                 question_bank.py resume_service.py role_profiles.py telemetry.py
      resume/    extract.py parse.py export.py
      resume_studio/ ai_service.py ats_service.py document_extractor.py resume_optimizer.py resume_parser.py
  migrations/    env.py + 10 versions (head: f9c3b7a1e502)
  tests/         22 files, 123 tests
  scripts/       bootstrap.py create_super_admin.py seed_courses.py seed_plans.py
                 sync_dev_sqlite_schema.py
```

Target conventions (not applied yet, imports would churn): `services/{payments,courses,chat}`,
`repositories/`, `tasks/`. `services/ai` already separates provider from business logic.

## 3. Frontend layout (actual)

```
nitya-cloud-tech/src/
  app/
    (marketing)  page.tsx about careers consulting contact hire-talent proof programs
                 recorded services workshops terms privacy-policy rules
    courses/     page.tsx (discovery) + [slug]/page.tsx (detail) + course-explorer.tsx
    pricing/     page.tsx
    login/ signup/ admin/login/
    dashboard/   page.tsx courses/ ai-resume-builder/ interview/ billing/
                 chat/ assignments/ attendance/ notifications/ certificates/
    admin/(dashboard)/ page + ai-interview-coach ai-products ai-resume-builder
                       analytics audit-logs batches chat coupons courses/[id]
                       enrollments instructors interview-templates orders plans
                       popups settings testing users
    api/         session, admin/{session,proxy,login,logout,chatbot-leads}, auth/register,
                 user/proxy, public-config, create_order, save_payment, recorded/*, …
  Components/    marketing sections, Navbar, Footer, ui/ (kit), shell/ (app shells),
                 theme/ (provider+script+toggle), ai/, interviewer/, lms/
  lib/           adminApi.ts adminSession.ts courseCatalog.ts db.ts rateLimit.ts
                 generateEnrollmentPDF.ts interviewerVoice.ts
```

`Components/` keeps its historical capital-C name; every new import uses `@/Components/...` to
avoid the TS1149 case-collision that Windows otherwise reports.

## 4. Duplication / dead code found

| Item | Status |
|---|---|
| `Components/admin/AdminShell.tsx` | **removed** — replaced by `Components/shell/admin-shell.tsx` |
| `components/ui` vs `Components/ui` | same directory on Windows; canonical casing is `Components` |
| Static `programs/live/data/programData.ts` (1002 lines) | still used by marketing pages; duplicated by DB courses — future consolidation |
| `recorded/*` legacy routes | still live (OTP video access); VdoCipher optional, Drive is the supported path |
| `test-pdf` route | dev utility, harmless |

## 5. Unused / dead configuration

| Variable | Finding |
|---|---|
| `VDOCIPHER_API_SECRET` | only used by legacy `recorded/video_access`; not required for Drive delivery |
| `BUSINESS_TIMEZONE` | read by billing period helper; harmless |
| `BACKEND_API_TOKEN` | **no reference** in source — safe to drop |
| `ADMIN_PASSWORD` | legacy `/api/admin/login` fallback; removal pending SEC-05 |
| Frontend `DEEPSEEK_*` / `AI_PROVIDER` copies | **no reference** in frontend source — server-only |
| `GEMINI_API_KEY` | chatbot route only; optional |

## 6. Safe restructure policy

1. Move only when tests can prove equivalence.
2. One repository at a time; never merge histories.
3. Update `tsconfig` paths, imports and tests in the same change.
4. Keep `Components/` casing until a deliberate, case-only rename pass on a case-sensitive clone.
