# Hostinger KVM 1 (4 GB RAM, Ubuntu) Deployment Architecture

## Realistic 4 GB RAM Memory Budget
| Component | Steady RAM | Peak RAM | Notes |
|---|---:|---:|---|
| Ubuntu OS + systemd + journald | 350 MB | 450 MB | Minimal server packages |
| Nginx reverse proxy + TLS | 30 MB | 60 MB | `client_max_body_size 12m;` |
| MySQL 8 (tuned `innodb_buffer_pool_size=512M`) | 550 MB | 750 MB | Local DB on same VPS |
| FastAPI (2 Uvicorn workers) | 380 MB | 580 MB | `uvicorn --workers 2` |
| Tesseract OCR subprocess (max 2 concurrent via semaphore) | 0 MB idle | 350 MB | `MAX_CONCURRENT_EXTRACTIONS=2` |
| Next.js production server (`node`) | 260 MB | 420 MB | Built on Linux CI / VPS |
| **Total** | **~1.57 GB** | **~2.61 GB** | **~1.39 GB headroom** (add 2 GB swapfile) |

## Key Environment Variables
```env
MAX_CONCURRENT_EXTRACTIONS=2
MAX_UPLOAD_MB=10
ENABLE_GEMMA_VISION=false   # Enable only after user-consent disclosure
TESSERACT_CMD=/usr/bin/tesseract
```

## Operational Recommendations
- **Swap:** Create a `2 GB` swapfile (`swapon --show`) as OOM safety net.
- **Systemd:** `Restart=always`, `RestartSec=3`, `MemoryMax=900M` on API unit.
- **Nginx:** `proxy_read_timeout 90s;`, `client_max_body_size 12m;`.
- **Health Check:** `GET /api/v1/health` (liveness) + `tesseract_status()` (OCR check).
- **Backups:** Daily `mysqldump` compressed to off-VPS object storage; 14-day retention.
- **Rollback:** Symlinked release dirs (`/opt/nitya/releases/<sha>`) + `systemctl restart nitya-api nitya-web`.
