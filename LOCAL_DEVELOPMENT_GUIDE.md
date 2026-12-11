# LOCAL_DEVELOPMENT_GUIDE.md — Running Nitya CloudTech Without API Keys

Everything in Nitya CloudTech runs locally on your machine with **zero external API keys**, **no paid services**, and **SQLite** by default.

---

## 1. Prerequisites
- Python 3.11+ (`backend/venv`)
- Node.js 20+ / 22+ (`nitya-cloud-tech/`)

---

## 2. First-Time Local Setup (Zero-Key Mode)

### Step A — Start the FastAPI Core (`http://localhost:8000`)
```powershell
cd backend
.\venv\Scripts\Activate.ps1
Copy-Item .env.example .env   # skip if backend/.env already exists
.\venv\Scripts\python.exe -m alembic upgrade head
.\venv\Scripts\python.exe scripts\bootstrap.py
.\venv\Scripts\python.exe scripts\sync_dev_sqlite_schema.py
.\venv\Scripts\python.exe scripts\seed_plans.py
.\venv\Scripts\python.exe scripts\seed_courses.py
.\venv\Scripts\python.exe scripts\create_super_admin.py
.\venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
- Verify API health: `http://localhost:8000/api/v1/health`
- Verify AI provider mode: `http://localhost:8000/api/v1/public/ai-health` -> reports `mode: "local_offline"` when `DEEPSEEK_API_KEY` is blank and `AI_LOCAL_FALLBACK=true`.

### Step B — Start the Next.js Frontend (`http://localhost:3000`)
```powershell
cd nitya-cloud-tech
npm install
Copy-Item .env.example .env.local   # skip if .env.local already exists
npm run dev
```
- Public site: `http://localhost:3000`
- Student portal: `http://localhost:3000/login` -> `/dashboard`
- Admin & Instructor ERP: `http://localhost:3000/admin/login` -> `/admin`

### Demo login accounts (dev only)

`backend/scripts/bootstrap.py` seeds these accounts whenever `APP_ENV` is not
`production`. They are read from `backend/.env`; change the values there and
re-run `python scripts\bootstrap.py` to refresh them.

| Role | Email | Password | Login page |
| --- | --- | --- | --- |
| Admin (Super Admin) | `admin@gmail.com` | `123456` | `http://localhost:3000/admin/login` |
| Trainer / Instructor | `testt@gmail.com` | `123456` | `http://localhost:3000/admin/login` |
| Student | `tests@gmail.com` | `123456` | `http://localhost:3000/login` |

Instructors are seeded as active and email-verified with
`must_change_password = false`, so the demo password works immediately.
Never reuse these credentials outside local development.

---

## 3. What Works Locally in Demo / Offline Mode

Every mock response is explicitly labeled **Demo / Local Mode (Not real AI)** in the UI and tagged `model="local-offline"` / `local_fallback: true` in JSON payloads.

1. **AI Resume Builder (`/dashboard/resume`):**
   - Upload real `.pdf` or `.docx` resumes (parsed locally via PyMuPDF / `python-docx`).
   - Edit all sections, preview Classic/Modern/Minimal layouts, export PDF and DOCX.
   - Run deterministic local ATS keyword scoring and labeled offline bullet/summary suggestions.
2. **AI Interview Coach (`/dashboard/interview`):**
   - Upload or attach a resume and optional job description.
   - Retrieves curated questions from `interview_question_bank`, runs deterministic local answer scoring/follow-ups, active-minute billing, pause/resume, session recovery, browser `speechSynthesis`, `SpeechRecognition` (or text fallback), and final report.
3. **Admin Dashboard & Testing Center (`/admin` & `/admin/testing`):**
   - Manage students, create/reset instructors, assign courses, share/pin HTTPS Google Drive course links, post pinned announcements, toggle product availability, monitor active AI mode & token usage, and test Resume Builder & Interview Coach using isolated synthetic fixtures.
4. **Forgot Password / Email:**
   - Generates hashed 30-minute reset tokens locally without failing when SMTP credentials are empty.

---

## 4. Switching to Real DeepSeek & SMTP Later

When you have credentials, edit `backend/.env` and restart Uvicorn — **zero frontend changes required**:
```ini
AI_PROVIDER=deepseek
DEEPSEEK_API_KEY=sk-your-deepseek-key
DEEPSEEK_MODEL=deepseek-chat
AI_LOCAL_FALLBACK=false

SMTP_HOST=smtp.hostinger.com
SMTP_PORT=465
SMTP_USERNAME=no-reply@yourdomain.com
SMTP_PASSWORD=your-app-password
SMTP_FROM=Nitya CloudTech <no-reply@yourdomain.com>
```
