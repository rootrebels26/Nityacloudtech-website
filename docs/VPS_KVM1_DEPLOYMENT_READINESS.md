# Hostinger VPS KVM 1 Deployment Readiness

## 1. Deployment Configuration Inspected
- **Systemd Service (`deploy/nct-api.service`):** `uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 2 --proxy-headers --timeout-keep-alive 30 --no-server-header`, `NoNewPrivileges=true`, `PrivateTmp=true`, `ProtectSystem=full`. Status: `VERIFIED`.
- **Nginx Reverse Proxy (`deploy/nginx.conf`):** HTTP→HTTPS `301` redirect, TLS 1.2/1.3, `client_max_body_size 12m`, `gzip`, `limit_req_zone` (`api` 10r/s, `auth` 5r/m), `X-Accel-Redirect` internal `/private/` upload serving, `/_next/static/` 30-day immutable cache. Status: `VERIFIED`.
- **Container & Healthcheck (`backend/Dockerfile`, `backend/app/api/v1/health.py`):** 2 Uvicorn workers, `HEALTHCHECK` polling `/api/v1/health`, readiness probe `/api/v1/health/ready` checking `SELECT 1` and required config. Status: `VERIFIED`.
- **Database Pooling (`backend/app/core/db.py`):** `pool_size=5`, `max_overflow=5`, `pool_pre_ping=True`, `pool_recycle=1800` (max 10 connections per worker = 20 total connections across 2 workers, safe for MySQL on KVM 1). Status: `VERIFIED`.

## 2. Realistic Capacity & Operational Boundaries (KVM 1: 1 vCPU / 4 GB RAM)
- **Uvicorn Workers:** `--workers 2` keeps API RSS around ~300–350 MB, leaving headroom for Next.js (`~300–500 MB`) and MySQL (`~512 MB–1 GB`).
- **Concurrency Limits:** Suitable for low-to-moderate concurrent traffic (~10–20 req/s burst per Nginx `limit_req`). Heavy OCR / PDF extraction / AI inference calls are bounded by `AI_TIMEOUT_SECONDS=60` and should not be scaled to high concurrent batch uploads on a single KVM 1 node without externalizing OCR/AI queues.
- **Required Pre-Deploy Secrets:** `SECRET_KEY`, `DATABASE_URL` (MySQL), `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SMTP_*` credentials, and `ADMIN_SESSION_SECRET` / `OTP_SECRET`. Status: `BLOCKED BY MISSING CREDENTIALS` (for live Razorpay/SMTP).
