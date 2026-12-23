# Database Backup and Restore Guide

## 1. Automated Backup (`deploy/backup.sh`)
- Always run a full MySQL logical dump (`mysqldump --single-transaction --routines --triggers`) and archive `backend/uploads/` before any migration or release.
- Store backups outside the application working directory with `chmod 600`.

## 2. Manual Backup Commands
```bash
mysqldump -u nct_user -p --single-transaction --quick nitya_prod > /var/backups/nct_$(date +%F_%H%M).sql
tar -czf /var/backups/nct_uploads_$(date +%F_%H%M).tar.gz /home/nct/app/backend/uploads
```

## 3. Restore Procedure
1. Stop `nct-api` (`sudo systemctl stop nct-api`).
2. Restore MySQL dump: `mysql -u nct_user -p nitya_prod < /var/backups/nct_<timestamp>.sql`.
3. Restore `uploads/` if needed: `tar -xzf /var/backups/nct_uploads_<timestamp>.tar.gz -C /`.
4. Start `nct-api` (`sudo systemctl start nct-api`) and verify `/api/v1/health/ready`.
