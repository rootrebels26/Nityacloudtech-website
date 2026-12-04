# DEPLOYMENT_GUIDE.md — Local Development & Hostinger VPS Production Guide

This guide covers both:
1. **Running locally today without any API keys** (SQLite + local offline AI fallback + browser speech).
2. **Production deployment on a Hostinger Ubuntu VPS** (Nginx + Next.js + FastAPI/Uvicorn + MySQL + Systemd + HTTPS + Backups).

---

## 1. Local Development (Zero External API Keys Required)

### Prerequisites
- Python 3.11+
- Node.js 20+ / 22+

### Step 1 — Start the FastAPI Backend
```powershell
cd backend
.\venv\Scripts\Activate.ps1        # or: python -m venv venv; .\venv\Scripts\Activate.ps1; pip install -r requirements.txt
Copy-Item .env.example .env         # only if .env does not exist yet
.\venv\Scripts\python.exe scripts\bootstrap.py
.\venv\Scripts\python.exe scripts\sync_dev_sqlite_schema.py
.\venv\Scripts\python.exe scripts\seed_plans.py
.\venv\Scripts\python.exe scripts\seed_courses.py
.\venv\Scripts\python.exe scripts\create_super_admin.py
.\venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
- API Docs: `http://localhost:8000/docs`
- Health: `http://localhost:8000/api/v1/health`
- Without `DEEPSEEK_API_KEY`, the backend automatically uses **Local Offline Mode** in development (`AI_LOCAL_FALLBACK=true`) so Resume Builder, Interview Coach, and the Admin Testing Center work locally. Once you obtain a DeepSeek key, set `DEEPSEEK_API_KEY=sk-...` in `backend/.env` and restart Uvicorn.

### Step 2 — Start the Next.js Frontend
```powershell
cd nitya-cloud-tech
npm install
Copy-Item .env.example .env.local   # only if .env.local does not exist yet
npm run dev
```
- Website: `http://localhost:3000`
- Student Portal: `http://localhost:3000/login` -> `/dashboard`
- Admin & Instructor Portal: `http://localhost:3000/admin/login` -> `/admin`

---

## 2. Hostinger VPS Production Architecture

Shared hosting does **not** support persistent Python/FastAPI processes. Use a Hostinger KVM VPS (Ubuntu 22.04/24.04 LTS, 4 GB RAM recommended).

```
Internet (HTTPS 443)
   └─► Nginx (TLS, gzip, rate limiting, WebSocket upgrade)
         ├─ /api/v1/*   ──► Uvicorn / FastAPI (127.0.0.1:8000, systemd)
         ├─ /private/*  ──► Internal X-Accel-Redirect uploads
         └─ /*          ──► Next.js 16 (127.0.0.1:3000, systemd / pm2)
                              └─► MySQL 8 (127.0.0.1:3306)
```

---

## 3. Production Environment Variables

### `backend/.env` (never commit)
```ini
APP_ENV=production
APP_DEBUG=false
SECRET_KEY=<generate 64-char random secret>
DATABASE_URL=mysql+pymysql://nitya_app:<STRONG_DB_PASS>@127.0.0.1:3306/nitya_cloudtech?charset=utf8mb4
ALLOWED_ORIGINS=https://nityacloudtech.com,https://www.nityacloudtech.com

AI_PROVIDER=deepseek
DEEPSEEK_API_KEY=<your-deepseek-key>
DEEPSEEK_MODEL=deepseek-chat
DEEPSEEK_BASE_URL=https://api.deepseek.com
AI_LOCAL_FALLBACK=false
AI_TIMEOUT_SECONDS=45
AI_MAX_RETRIES=2

SMTP_HOST=smtp.hostinger.com
SMTP_PORT=587
SMTP_USERNAME=<your-smtp-email>
SMTP_PASSWORD=<your-smtp-app-password>
SMTP_FROM=Nitya CloudTech <no-reply@nityacloudtech.com>

RAZORPAY_KEY_ID=<your-razorpay-key-id>
RAZORPAY_KEY_SECRET=<your-razorpay-key-secret>
RAZORPAY_WEBHOOK_SECRET=<your-razorpay-webhook-secret>

UPLOAD_DIR=/home/nct/app/backend/uploads
MAX_UPLOAD_MB=10
FRONTEND_URL=https://nityacloudtech.com
BACKEND_URL=https://nityacloudtech.com
```

### `nitya-cloud-tech/.env` (never commit)
```ini
NODE_ENV=production
BACKEND_URL=http://127.0.0.1:8000
FRONTEND_URL=https://nityacloudtech.com
ADMIN_SESSION_SECRET=<generate 48-char random secret>
OTP_SECRET=<generate 48-char random secret>
TRUST_PROXY=1

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=nitya_app
DB_PASSWORD=<STRONG_DB_PASS>
DB_NAME=nitya_cloudtech

RAZORPAY_KEY_ID=<your-razorpay-key-id>
RAZORPAY_KEY_SECRET=<your-razorpay-key-secret>
NEXT_PUBLIC_RAZORPAY_KEY_ID=<your-razorpay-key-id>
```

---

## 4. VPS Setup Checklist

1. **System packages & firewall:**
   ```bash
   sudo apt update && sudo apt install -y python3.11 python3.11-venv nodejs npm nginx mysql-server certbot python3-certbot-nginx tesseract-ocr ufw
   sudo ufw allow OpenSSH
   sudo ufw allow 'Nginx Full'
   sudo ufw enable
   ```
2. **Create service user & directories:**
   ```bash
   sudo useradd -m -s /bin/bash nct
   sudo mkdir -p /var/log/nct /var/backups/nct
   sudo chown -R nct:nct /var/log/nct /var/backups/nct
   ```
3. **Database migration (non-destructive!):**
   ```bash
   # Always take a snapshot before running Alembic on production MySQL
   mysqldump -u nitya_app -p nitya_cloudtech > /var/backups/nct/pre_upgrade_$(date +%F_%H%M).sql
   cd /home/nct/app/backend
   ./venv/bin/alembic upgrade head
   ./venv/bin/python scripts/bootstrap.py
   ```
4. **Build frontend & install systemd units:**
   - Copy `deploy/nct-api.service` to `/etc/systemd/system/nct-api.service`
   - Configure a systemd unit for Next.js (`npm run build && npm run start -- -H 127.0.0.1 -p 3000`)
   - Copy `deploy/nginx.conf` to `/etc/nginx/sites-available/nityacloudtech`, replace `example.com`, symlink to `sites-enabled`, test with `sudo nginx -t`, reload Nginx, then run `sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com`.
5. **Backups & Rollback:**
   - Schedule `deploy/backup.sh` via cron (`0 2 * * * /home/nct/app/deploy/backup.sh`).
   - **Rollback:** `git checkout <previous-tag>`, restore SQL backup if schema changed (`mysql nitya_cloudtech < backup.sql`), rebuild Next.js, and `sudo systemctl restart nct-api nct-web`.
