# LMS Course Validity and Expiry Audit

**Date:** 2026-12-21  
**Status:** FIXED AND RETESTED

## 1. Validity Configuration & Calendar-Month Policy
- `Course` supports `validity_months` (calendar months, e.g. `1, 3, 6, 12`) and `validity_days` (custom days), or `None`/`0` for lifetime/no-expiry.
- `add_calendar_months(moment, months)` in `backend/app/services/periods.py` calculates expiry from `order.paid_at` (payment confirmation UTC timestamp) with month-end clamping (`31 Aug 2026 + 6m -> 28 Feb 2027`, `21 Dec 2026 + 6m -> 21 Jun 2027`, `29 Feb 2024 + 12m -> 28 Feb 2025`).
- Validity is snapshotted onto `Enrollment.access_expires_at` at purchase confirmation; later admin edits to `Course.validity_days` / `validity_months` affect future purchases only.

## 2. Critical Defect Found & Fixed
- **Material Download Expiry Bypass (`admin_courses.py::download_material`):** Checked `Enrollment.status == "active"` without checking `access_expires_at > utcnow()`. **Fixed** to enforce `(Enrollment.access_expires_at.is_(None)) | (Enrollment.access_expires_at > now)`.
- **Admin Renewal Blocked (`admin.py::admin_assign_course`):** Treated expired `status="active"` rows as `already_enrolled=True`. **Fixed** to check `access_expires_at > now` and support `extend_months` in `PATCH /admin/users/{user_id}/enrollments/{enrollment_id}`.
- **Expired Course Visibility (`student.py::my_enrollments`):** Active `items` excludes expired courses; `expired_items` now exposes expired enrollments separately while preserving `Order`, `Payment`, `Invoice`, and `Enrollment` history.
- **Note on External Links:** Google Drive links (`recording_drive_link_enc`) and WhatsApp links stored outside the server cannot be revoked remotely once shared; server-hosted PDFs/materials and course rooms/APIs are strictly blocked upon expiry.
