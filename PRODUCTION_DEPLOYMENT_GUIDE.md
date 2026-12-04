# PRODUCTION_DEPLOYMENT_GUIDE.md — Hostinger VPS Staging-First Deployment

**Target:** Hostinger KVM VPS (Ubuntu 22.04/24.04 LTS, 4+ GB RAM) running Nginx -> Next.js (`127.0.0.1:3000`) + FastAPI/Uvicorn (`127.0.0.1:8000`) + MySQL 8 (`127.0.0.1:3306`).  
**Rule:** Always deploy to staging / backup snapshot first without interrupting live customer traffic. Never enable `AI_LOCAL_FALLBACK=true` in production.

---

## 1. Environment Configuration

### `backend/.env` (0600 permissions, never commit)
```ini
APP_ENV=production
APP_DEBUG=false
SECRET_KEY=<64-char random secret>
DATABASE_URL=mysql+pymysql://nitya_app:<STRONG_DB_PASS>@127.0.0.1:3306/nitya_cloudtech?charset=utf8mb4
ALLOWED_ORIGINS=https://nityacloudtech.com,https://www.nityacloudtech.com

AI_PROVIDER=deepseek
DEEPSEEK_API_KEY=<deepseek-api-key>
DEEPSEEK_MODEL=deepseek-chat
DEEPSEEK_BASE_URL=https://api.deepseek.com
AI_LOCAL_FALLBACK=false
AI_TIMEOUT_SECONDS=45
AI_MAX_RETRIES=2

SMTP_HOST=smtp.hostinger.com
SMTP_PORT=465
SMTP_USERNAME=<smtp-user>
SMTP_PASSWORD=<smtp-app-password>
SMTP_FROM=Nitya CloudTech <no-reply@nityacloudtech.com>

RAZORPAY_KEY_ID=<razorpay-key-id>
RAZORPAY_KEY_SECRET=<razorpay-key-secret>
RAZORPAY_WEBHOOK_SECRET=<razorpay-webhook-secret>

UPLOAD_DIR=/home/nct/app/backend/uploads
MAX_UPLOAD_MB=10
FRONTEND_URL=https://nityacloudtech.com
BACKEND_URL=https://nityacloudtech.com
```

### `nitya-cloud-tech/.env` (0600 permissions, never commit)
```ini
NODE_ENV=production
BACKEND_URL=http://127.0.0.1:8000
FRONTEND_URL=https://nityacloudtech.com
ADMIN_SESSION_SECRET=<48-char random secret>
OTP_SECRET=<48-char random secret>
TRUST_PROXY=1

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=nitya_app
DB_PASSWORD=<STRONG_DB_PASS>
DB_NAME=nitya_cloudtech

RAZORPAY_KEY_ID=<razorpay-key-id>
RAZORPAY_KEY_SECRET=<razorpay-key-secret>
NEXT_PUBLIC_RAZORPAY_KEY_ID=<razorpay-key-id>
```

---

## 2. Staging-First Deployment & Database Migration

1. **Snapshot existing live MySQL & uploads before any change:**
   ```bash
   sudo mkdir -p /var/backups/nct
   mysqldump --single-transaction -u nitya_app -p nitya_cloudtech > /var/backups/nct/pre_deploy_$(date +%F_%H%M).sql
   tar -czf /var/backups/nct/uploads_$(date +%F_%H%M).tar.gz /home/nct/app/backend/uploads
   ```
2. **Deploy code to staging directory / staging domain first (`staging.nityacloudtech.com`):**
   - Run `cd backend && ./venv/bin/alembic upgrade head` against staging DB first to confirm additive migrations apply cleanly with zero data loss.
   - Smoke test `/api/v1/health`, `/api/v1/public/ai-health`, `/admin/testing`, and student login before switching production symlink/service.
3. **Production build & ASGI startup:**
   ```bash
   cd /home/nct/app/backend
   ./venv/bin/pip install -r requirements.txt
   ./venv/bin/alembic upgrade head
   ./venv/bin/python scripts/bootstrap.py

   cd /home/nct/app/nitya-cloud-tech
   npm ci --omit=dev
   npm run build
   ```
4. **Systemd supervision (`deploy/nct-api.service` + Next.js unit):**
   - Run FastAPI with Uvicorn ASGI workers (`uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 2` — never `--reload` in production).
   - Run Next.js with `npm run start -- -H 127.0.0.1 -p 3000`.
5. **Nginx & HTTPS (`deploy/nginx.conf`):**
   - Reverse proxy `/api/v1/*` (with WebSocket `Upgrade` headers for `/api/v1/ws/*`) to `127.0.0.1:8000` and `/*` to `127.0.0.1:3000`.
   - Enable TLS via Certbot: `sudo certbot --nginx -d nityacloudtech.com -d www.nityacloudtech.com`.
6. **Health checks & logs:**
   - Monitor `/api/v1/health`, `/api/v1/public/ai-health`, and `journalctl -u nct-api -u nct-web -f`.
7. **Rollback Plan:**
   ```bash
   git checkout <previous-known-good-tag>
   mysql -u nitya_app -p nitya_cloudtech < /var/backups/nct/pre_deploy_<timestamp>.sql
   cd /home/nct/app/nitya-cloud-tech && npm ci --omit=dev && npm run build
   sudo systemctl restart nct-api nct-web
   ```

---

## 3. Troubleshooting Quick Reference

- **`503 PROVIDER_UNAVAILABLE` on AI routes in prod:** `DEEPSEEK_API_KEY` missing/invalid or upstream rate limit — check `/admin/monitoring` failure logs and key validity.
- **CORS or CSRF errors behind Nginx:** Ensure `TRUST_PROXY=1` on Next.js and `ALLOWED_ORIGINS` matches exact `https://` domain on FastAPI.
- **Google Drive video shows "Request Access":** Drive sharing permissions belong to the instructor in Google Drive; verify folder/file sharing is set cleanly for enrolled learners.
