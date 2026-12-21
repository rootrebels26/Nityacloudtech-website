# Phase 6 — Final Hostinger KVM 1 (4 GB RAM, Ubuntu) Deployment Checklist

**Date:** 2026-12-21  
**Verdict:** **CONDITIONALLY READY FOR STAGING** *(Linux VPS build, RSS measurement, and E2E staging checks must be run directly on the Ubuntu VPS before production cutover).*

## 1. Ubuntu System Setup
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y python3.11 python3.11-venv python3-pip tesseract-ocr tesseract-ocr-eng tesseract-ocr-osd nginx certbot python3-certbot-nginx mysql-server git
# Add 2 GB swapfile as OOM safety buffer
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## 2. Backend Deployment (FastAPI + MySQL)
```bash
cd /opt/nitya/current/backend
python3.11 -m venv venv
./venv/bin/pip install --upgrade pip && ./venv/bin/pip install -r requirements.txt
# Required env vars in /opt/nitya/.env (chmod 600, never commit!)
# MAX_CONCURRENT_EXTRACTIONS=2
# MAX_UPLOAD_MB=10
# ENABLE_GEMMA_VISION=false
# TESSERACT_CMD=/usr/bin/tesseract
# DATABASE_URL=mysql+pymysql://...
```
Verify before starting:
```bash
./venv/bin/pytest tests -q --ignore=tests/fixtures
./venv/bin/python scripts/measure_linux_rss.py
```

## 3. Frontend Build & Run (Next.js)
```bash
cd /opt/nitya/current/nitya-cloud-tech
npm ci
npx tsc --noEmit
npm run build
```

## 4. `systemd` Units (Example)
- `nitya-api.service`: `ExecStart=/opt/nitya/current/backend/venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 2`, `Restart=always`, `MemoryMax=950M`.
- `nitya-web.service`: `ExecStart=/usr/bin/npm start`, `Restart=always`, `MemoryMax=600M`.

## 5. Nginx + SSL + Firewall
- `client_max_body_size 12m;`
- `proxy_read_timeout 90s;`
- `sudo certbot --nginx -d yourdomain.com`
- `sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable`

## 6. Backups, Monitoring & Rollback
- **MySQL Backup:** Daily `mysqldump --single-transaction` compressed off-VPS (14-day retention).
- **Log Rotation:** `/etc/logrotate.d/nitya` (daily, 14 rotations, `compress`).
- **Health Check:** `GET /api/v1/health` + `tesseract_status()`.
- **Rollback:** Repoint `/opt/nitya/current` symlink to previous release dir and run `sudo systemctl restart nitya-api nitya-web`.
