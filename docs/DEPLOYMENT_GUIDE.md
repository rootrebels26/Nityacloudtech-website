# DEPLOYMENT_GUIDE.md

> **Scope note:** Phase 1–2 deliverable. Sections 1–3 are **executable today** for the existing website. Sections 4–7 are the target VPS topology, to be finalised in Phase 16 once the FastAPI core exists.

---

## 1. Local setup — existing website (`nitya-cloud-tech`)

### 1.1 Prerequisites (verified in this environment)

| Tool | Found |
| --- | --- |
| Node.js | **v24.15.0** |
| npm | **11.12.1** |
| Python | **3.11.9** |
| Docker | ✅ installed |
| MySQL server | ❓ not listening on 3306 in this environment |

### 1.2 Steps

```powershell
cd "nitya-cloud-tech"
npm install
Copy-Item .env.example .env.local   # then fill in real values (see §1.3)
npm run dev                          # http://localhost:3000
```

> ⚠️ **Verified gap:** the repository shipped with **no `.env` and no `.env.example`**. Without one, `src/lib/db.ts` receives `undefined` for every connection field and every API route fails at query time. `.env.example` has now been added (values intentionally blank).

### 1.3 Required environment variables

| Variable | Required for | Notes |
| --- | --- | --- |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | every DB route | MySQL 8 |
| `DB_PORT` | optional | default 3306 |
| `ADMIN_PASSWORD` | `/admin/login` | will be replaced by real auth in Phase 4 |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | order creation | **server only** |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Checkout `key:` | public by design |
| `EMAIL_USER`, `EMAIL_PASS` | enrollment + OTP email | Gmail app password |
| `GEMINI_API_KEY` | chatbot | |
| `VDOCIPHER_API_SECRET` | recorded video playback | |
| `NEXT_PUBLIC_API_URL` | careers forms | legacy PHP host |
| `NEXT_PUBLIC_META_PIXEL_ID` | Meta Pixel | |

### 1.4 Database bootstrap (schema is not in the repo)

The 8 legacy tables must exist before the app is usable locally. Because the production schema was never committed, create them locally with this matching DDL (columns verified from the SQL statements in the code):

```sql
CREATE DATABASE IF NOT EXISTS nitya_cloudtech CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE nitya_cloudtech;

CREATE TABLE IF NOT EXISTS recorded_registration (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL, email VARCHAR(255) NOT NULL, phone VARCHAR(20) NOT NULL,
  college VARCHAR(160), courseSlug VARCHAR(80) NOT NULL, courseTitle VARCHAR(160) NOT NULL,
  paymentId VARCHAR(64), orderId VARCHAR(64), type VARCHAR(20) NOT NULL,
  paymentStatus VARCHAR(20) NOT NULL DEFAULT 'paid',
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_email_slug (email, courseSlug), KEY idx_created (createdAt)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS recorded_access_otps (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL, courseSlug VARCHAR(80) NOT NULL, otp VARCHAR(10) NOT NULL,
  expiresAt DATETIME NOT NULL, verified TINYINT(1) NOT NULL DEFAULT 0,
  KEY idx_lookup (email, courseSlug, verified)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS coupons (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(40) NOT NULL, workshop_slug VARCHAR(80) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1, expiry_date DATE NULL,
  UNIQUE KEY uq_code_slug (code, workshop_slug)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS workshop_registrations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120), email VARCHAR(255), phone VARCHAR(20), workshop VARCHAR(120),
  amount DECIMAL(10,2), createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS metastudent_leads (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120), email VARCHAR(255), phone VARCHAR(20), college VARCHAR(160),
  qualification VARCHAR(80), current_year VARCHAR(40), course VARCHAR(120),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chatbot_leads (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120), phone VARCHAR(20), interest VARCHAR(120), message TEXT,
  status VARCHAR(32) NOT NULL DEFAULT 'New', notes TEXT, source VARCHAR(64),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contact (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120), email VARCHAR(255), phone VARCHAR(20), subject VARCHAR(160),
  program VARCHAR(120), career VARCHAR(120), message TEXT,
  status VARCHAR(32) DEFAULT 'New', source VARCHAR(64),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS testimonials (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120), role VARCHAR(120), message TEXT, rating INT, slug VARCHAR(80),
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
```

> These are **local-development** DDL only, reconstructed from code. The production MySQL schema remains authoritative — export it with `mysqldump --no-data` and diff before Phase 7.

### 1.5 Local verification checklist

| Check | Expected |
| --- | --- |
| `npm run build` | succeeds |
| `GET /` | homepage renders |
| `POST /api/contact` | `{success:true}` and a row in `contact` |
| `/admin/login` with `ADMIN_PASSWORD` | redirects to `/admin/leads` |
| `/programs/live/microsoft-fabric-data-engineer` | detail page renders |
| Razorpay test checkout | use **test keys only** until Phase 7 |

---

## 2. Local setup — FastAPI core (Phase 3+)

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python scripts/verify_env.py          # fails fast on missing/invalid config
alembic upgrade head                  # creates all new tables
python scripts/create_super_admin.py  # interactive; no public admin registration
python scripts/seed_plans.py
python scripts/seed_courses.py        # imports the existing TS catalogues
uvicorn app.main:app --reload --port 8000
```

| URL | Service |
| --- | --- |
| `http://localhost:8000/docs` | OpenAPI UI |
| `http://localhost:8000/api/v1/health` | liveness |
| `http://localhost:3000` | website (Next.js) |

## 3. Backup and checkpoint discipline (mandatory before every phase)

```powershell
# database (production MySQL)
mysqldump -h $env:DB_HOST -u $env:DB_USER -p --single-transaction --routines `
  --triggers $env:DB_NAME > "backups/nitya-$(Get-Date -Format yyyyMMdd-HHmm).sql"

# code
cd "nitya-cloud-tech"; git add -A; git commit -m "checkpoint: before phase N"
```

Baseline already captured: **`ccabb74`** in `nitya-cloud-tech`.

---

## 4. Target production topology — Hostinger VPS, 4 GB RAM

```
Internet ──► Nginx :443 (TLS, HSTS, gzip/brotli, rate limits)
              ├── /            → Next.js  (127.0.0.1:3000, pm2, 1 node process)
              ├── /api/v1/     → FastAPI  (127.0.0.1:8000, uvicorn 2 workers)
              ├── /ai/         → Next.js reverse proxy to the two AI frontends
              └── /private/    → X-Accel-Redirect internal (entitled files only)
                             MySQL 8 :3306 (127.0.0.1 only)
                             Redis (optional, 30 MB, cache + throttle)
                             uploads/  (persistent volume, 750 perms, no exec)
```

### Memory budget (targets for a 4 GB box)

| Process | Budget |
| --- | --- |
| MySQL | 400–600 MB (`innodb_buffer_pool_size=256M`, `max_connections=60`) |
| Next.js (`pm2`, `--max-old-space-size=640`) | 300–450 MB |
| uvicorn × 2 workers | 250–350 MB |
| Redis (optional) | 30–60 MB |
| Nginx | 20 MB |
| OS + agents | ~400 MB |
| **Headroom** | **~1.5–2 GB** |

**Hard rules:** never run local LLMs (all AI calls are remote APIs); cap concurrent AI requests with the throttle table; build the Next.js bundle in CI, or add 2 GB swap before building on-box.

### Deployment steps (Phase 16, exact commands)

```bash
# 1. base system
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx mysql-server python3.11-venv git ufw fail2ban certbot python3-certbot-nginx

# 2. firewall
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw --force enable

# 3. services
sudo systemctl enable --now nginx mysql
sudo mysql_secure_installation

# 4. app user + code
sudo adduser --disabled-password --gecos "" nct
sudo -u nct -H git clone <repo> /home/nct/app

# 5. backend
cd /home/nct/app/backend
sudo -u nct python3 -m venv venv
sudo -u nct ./venv/bin/pip install -r requirements.txt
sudo -u nct ./venv/bin/python scripts/verify_env.py
sudo -u nct ./venv/bin/alembic upgrade head
sudo -u nct ./venv/bin/python scripts/create_super_admin.py

# 6. frontend build
cd /home/nct/app/nitya-cloud-tech
sudo -u nct npm ci && sudo -u nct npm run build

# 7. TLS
sudo certbot --nginx -d nityacloudtech.com -d www.nityacloudtech.com
sudo systemctl reload nginx
```

### systemd unit (backend)

```ini
[Unit]
Description=Nitya CloudTech FastAPI
After=network.target mysql.service

[Service]
User=nct
WorkingDirectory=/home/nct/app/backend
EnvironmentFile=/home/nct/app/backend/.env
ExecStart=/home/nct/app/backend/venv/bin/uvicorn app.main:app \
  --host 127.0.0.1 --port 8000 --workers 2 --proxy-headers --timeout-keep-alive 30
Restart=always
RestartSec=5
LimitNOFILE=4096

[Install]
WantedBy=multi-user.target
```

### Nginx essentials

```nginx
client_max_body_size 12m;                 # upload cap (matches backend limit)
limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
limit_req_zone $binary_remote_addr zone=auth:10m rate=5r/m;

location /api/v1/auth/ { limit_req zone=auth burst=5 nodelay; proxy_pass http://127.0.0.1:8000; }
location /api/v1/      { limit_req zone=api  burst=20 nodelay; proxy_pass http://127.0.0.1:8000; }

location /private/ {
    internal;                             # only reachable via X-Accel-Redirect
    alias /home/nct/app/uploads/;
}

add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options nosniff always;
add_header Referrer-Policy strict-origin-when-cross-origin always;
```

### Operations

| Concern | Implementation |
| --- | --- |
| Backups | `deploy/backup.sh` → `mysqldump` + `uploads/` tar → `/home/nct/backups`, 14-day rotation, cron `0 2 * * *` |
| Log rotation | `/etc/logrotate.d/nct` for uvicorn + pm2 logs, 14 days, compress |
| Health checks | `GET /api/v1/health` (backend), `GET /` (frontend), external uptime monitor |
| Restart policy | `Restart=always`, pm2 `max_restarts: 10`, `restart_delay: 4000` |
| Secrets | `.env` mode `600`, owned by `nct`, never in git, never in the Next.js bundle (only `NEXT_PUBLIC_*` is public) |

---

## 5. Pre-deployment checklist

- [ ] `git status` clean; checkpoint commit pushed
- [ ] `mysqldump` backup verified by restoring into a scratch DB
- [ ] `scripts/verify_env.py` passes with production values
- [ ] Real Razorpay keys set; **webhook registered** at `https://nityacloudtech.com/api/v1/webhooks/razorpay`
- [ ] `RAZORPAY_WEBHOOK_SECRET` set and a live test event returns `200`
- [ ] HTTPS enforced; HSTS present; `http` → `https` redirect verified
- [ ] `/docs` reachable or restricted (decide before go-live)
- [ ] `.env` not readable over HTTP; `/private/` returns 403 externally
- [ ] Legacy PHP careers endpoint still reachable, or documented as retired
- [ ] Sitemap/robots unchanged; Search Console re-check after deploy
- [ ] No secret present in `.next/static/**` (grep before release)
