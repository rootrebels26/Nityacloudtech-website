# Rollback Guide

1. **Stop Incoming Writes / Traffic (if needed):** Keep Nginx serving maintenance or point upstream back to the previous release.
2. **Revert Application Code:** Check out the previous known-good release tag/commit.
3. **Database Rollback (only if a migration was applied):**
   - Run `./venv/bin/alembic downgrade -1` if reversible, OR restore the pre-deploy MySQL backup (`docs/DATABASE_BACKUP_AND_RESTORE.md`).
4. **Rebuild & Restart:**
   - Rebuild Next.js (`npm run build`) if frontend changed.
   - Restart services: `sudo systemctl restart nct-api nct-web && sudo systemctl reload nginx`.
5. **Verify:** Confirm `GET /api/v1/health` and `GET /api/v1/health/ready` return `ok` / `ready`.
