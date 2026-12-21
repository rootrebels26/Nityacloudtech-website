# Interview Admin & RBAC Audit

- **Student Isolation:** Every session, resume, turn, and report endpoint enforces `_owned(db, user, session_id)` — students cannot access another student's data or modify credits/plans.
- **Course RBAC Verified (Phase 6):** `POST /api/v1/admin/courses` enforces `require_permission("courses.write")` (admin-only creation; instructors manage assigned courses only). Verified by `tests/test_roles.py` (**6/6 passed**).
- **Admin Controls:** Entitlement grants, trial controls, plan management, and audit logs live under existing admin ERP/billing routes (`test_admin_erp_*.py`).
