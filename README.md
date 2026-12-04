# Nitya CloudTech — Platform Monorepo

Two deployable applications, one database, one Nginx entry point.

```
nityacloud-tech/
├── backend/                  ← FastAPI  :8000   (business API, admin, quotas, payments)
├── nitya-cloud-tech/         ← Next.js  :3000   (public website + admin UI)   *see note
├── ai-resume-builder/        ← React+Vite       (AI Resume Builder, own FastAPI)
├── ai-interview-coach/       ← React+Vite       (AI Interview Coach, own FastAPI)
├── deploy/                   ← nginx.conf, systemd units, backup script
├── docs/                     ← audit, design, API and deployment documents
└── scripts/                  ← maintenance helpers (folder rename, etc.)
```

> **Folder naming note.** The website folder is still called `nitya-cloud-tech`
> because Windows/OneDrive held a lock on the directory during this refactor.
> Run `powershell -ExecutionPolicy Bypass -File scripts/rename-folders.ps1`
> **after closing VS Code** to get the canonical `frontend/` name. Git history
> and all code move with it; nothing inside the app changes.

## Start everything locally

```powershell
# 1. API (SQLite by default — no external services needed)
cd backend
python -m venv venv; .\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env         # then edit SECRET_KEY etc.
python scripts\bootstrap.py
alembic upgrade head
python scripts\seed_plans.py
python scripts\seed_courses.py
python scripts\create_super_admin.py
uvicorn app.main:app --reload --port 8000     # http://localhost:8000/docs

# 2. Website + admin
cd ..\nitya-cloud-tech
npm install
Copy-Item .env.example .env.local   # DB + Razorpay + BACKEND_URL
npm run dev                           # http://localhost:3000
```

## Where things live

| Concern | Location |
| --- | --- |
| Accounts, roles, plans, trials, quotas | `backend/app/api/v1/{auth,me}.py`, `backend/app/services/quota.py` |
| Payments, webhooks, fulfilment | `backend/app/services/billing.py`, `backend/app/api/v1/checkout.py` |
| Courses, materials, popups, coupons | `backend/app/api/v1/admin.py`, `backend/app/models/{catalog,content}.py` |
| AI resume / interview | `backend/app/services/ai/`, `backend/app/api/v1/{resumes,interviews}.py` |
| Public API contract | `docs/API_DOCUMENTATION.md` |
| Schema | `docs/DATABASE_DESIGN.md`, `backend/migrations/` |
| Production topology | `docs/DEPLOYMENT_GUIDE.md`, `deploy/` |

## Rules this codebase enforces

1. Prices, plans, quotas and popups live in the database — **never** in the bundle.
2. No access is granted without a verified Razorpay signature or webhook.
3. Quota is recorded server-side; the browser may only read it.
4. WhatsApp links stay encrypted at rest and are released only to verified buyers.
5. Admin routes require a real session plus a permission check, and every mutation is audited.

## Verification

```powershell
cd backend; .\venv\Scripts\python -m pytest -q      # backend suite
cd ..\nitya-cloud-tech; npm run build                # frontend typecheck/build
```
