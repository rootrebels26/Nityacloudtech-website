# Admin Manual Enrollment Audit

**Date:** 2026-12-22  
**Status:** VERIFIED

## 1. Manual Enrollment & Lifecycle (`backend/app/api/v1/admin.py`)
- `POST /api/v1/admin/users/{user_id}/enrollments`: manually enrolls a student with `days` or course `validity_months` / `validity_days` (or lifetime if unset), creates an `ADM-*` `Order` (`source="admin_grant"`, `total_inr=0`), notifies student and admins, and writes `AdminActivityLog(action="enrollment.assign")`.
- `PATCH /api/v1/admin/users/{user_id}/enrollments/{enrollment_id}`: updates `batch_id`, `status` (`active|suspended|revoked`), `extend_days`, or `extend_months` (using `add_calendar_months`), logging before/after snapshots to `AdminActivityLog(action="enrollment.update")`.
- `DELETE /api/v1/admin/users/{user_id}/enrollments/{enrollment_id}`: sets `status="revoked"` (preserving financial/order history) and logs `AdminActivityLog(action="enrollment.revoke")`.

## 2. RBAC & Security
- Verified in `test_e_manual_enrollment_audit_and_rbac`: Students and Instructors receive `403` on manual enrollment/revocation endpoints; revoked students immediately lose course room & material access (`403`).
