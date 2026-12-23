# Production Deployment Guide — Hostinger VPS KVM 1

## 1. Target Architecture
- **OS:** Ubuntu 22.04/24.04 LTS (KVM 1: 1 vCPU, 4 GB RAM)
- **Reverse Proxy:** Nginx (`deploy/nginx.conf`) — TLS 1.2/1.3, HTTP→HTTPS redirect, rate limiting (`api`: 10r/s, `auth`: 5r/m), `X-Accel-Redirect` for `/private/` uploads.
- **Backend:** FastAPI + Uvicorn (`deploy/nct-api.service`) with `--workers 2`, `pool_size=5`, `max_overflow=5`.
- **Frontend:** Next.js 16 production build (`npm run build` + `npm run start` on `127.0.0.1:3000`).
- **Database:** Local MySQL bound to `127.0.0.1:3306`.

## 2. Deployment Procedure
1. **Backup:** Run `deploy/backup.sh` (MySQL dump + `uploads/` archive).
2. **Backend Dependencies & Migrations:**
   ```bash
   cd /home/nct/app/backend
   ./venv/bin/pip install -r requirements.txt
   ./venv/bin/alembic upgrade head
   ```
3. **Frontend Build:**
   ```bash
   cd /home/nct/app/nitya-cloud-tech
   npm ci
   npx tsc --noEmit
   npm run build
   ```
4. **Restart Services:**
   ```bash
   sudo systemctl restart nct-api
   sudo systemctl restart nct-web
   sudo systemctl reload nginx
   ```
5. **Health & Smoke Checks:**
   - `curl -fsS http://127.0.0.1:8000/api/v1/health`
   - `curl -fsS http://127.0.0.1:8000/api/v1/health/ready`
   - Verify homepage (`/`), `/courses`, `/pricing`, and `/login` return `200 OK`.
