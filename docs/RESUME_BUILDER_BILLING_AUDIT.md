# AI Resume Builder Billing Audit

**Date:** 2026-12-21  
**Status:** FIXED AND RETESTED

## 1. Entitlement & Quota Architecture
- Controlled by `backend/app/services/quota.py` and `backend/app/services/entitlement_service.py`.
- Resolution order: `admin_unlimited` → `disabled` → `free_policy` → `subscription` → `trial` → `grant` → `none`.
- Tracked metrics: `resume_generated`, `resume_optimized`, `resume_download`.
- Append-only `usage_records` ledger + monthly `usage_counters` + FIFO `entitlement_grants` deduction by earliest `expires_at`.

## 2. Defects Found & Fixed
1. **Failed Export Charged User (`resumes.py::export_resume_pdf`, `export_resume_docx`):** `quota.consume()` ran *before* `build_resume_pdf` / `build_resume_docx`. **Fixed** to `quota.check_available()` before building and `quota.consume()` only after bytes are generated.
2. **Trial Cross-Month Reset (`quota.py::_available_for_metric`, `get_usage_summary`):** Trial usage read monthly `UsageCounter` instead of `Trial.resumes_used` / `Trial.downloads_used`. **Fixed** to read directly from the `Trial` row.
3. **Full Refund Did Not Revoke Plan Subscription (`admin_erp.py::issue_order_refund`):** **Fixed** to revoke `Subscription` rows (`status="revoked"`) on full refund when `revoke_access=True`.

## 3. Verified Behaviour
- Zero balance blocks generation/export with HTTP 429 `QUOTA_EXCEEDED` and `upgrade_url: "/pricing"`.
- Admin unlimited accounts consume 0 quota while recording audit telemetry (`LEDGER_ADMIN_UNLIMITED`).
