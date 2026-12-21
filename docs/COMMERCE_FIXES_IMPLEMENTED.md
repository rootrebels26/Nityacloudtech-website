# Commerce Fixes Implemented

**Date:** 2026-12-21

| # | Severity | File | Defect & Fix |
|---|---|---|---|
| 1 | Critical | `backend/app/api/v1/checkout.py` | Fixed `AttributeError` in `preview_plan_coupon` (`SubscriptionPlan.is_active` → `SubscriptionPlan.status == "active"`). |
| 2 | Critical | `backend/app/api/v1/admin_courses.py` | Fixed course expiry bypass in `download_material` by enforcing `(access_expires_at IS NULL) OR (access_expires_at > utcnow())`. |
| 3 | Critical | `backend/app/services/billing.py` | Removed duplicate `complete_free_order`; enabled Rs.0 free catalog checkout; added `product_code` validation, strict `course`/`plan` scope checks, guest `email_hash` per-user limit, and atomic conditional `used_count` update to prevent race over-redemption. |
| 4 | High | `backend/app/api/v1/checkout.py` | Fixed `order.paid` webhook handling (`payment_id` fallback + `db.flush()` before entitlement grant so `razorpay_payment_id` links to `Subscription`). |
| 5 | High | `backend/app/api/v1/admin_erp.py` | Updated `issue_order_refund` to revoke `Subscription` (`status="revoked"`) on full refund when `revoke_access=True`. |
| 6 | High | `backend/app/models/catalog.py`, `core/db.py`, `services/periods.py`, `admin_courses.py`, `admin.py` | Added `Course.validity_months` + `add_calendar_months()` with month-end clamping; fixed `admin_assign_course` so expired enrollments can be renewed; added `extend_months` to `admin_update_enrollment`. |
| 7 | High | `backend/app/api/v1/student.py` | Added `expired_items` to `GET /api/v1/me/enrollments` while keeping expired courses out of active `items`. |
| 8 | High | `backend/app/services/quota.py` | Fixed trial quota cross-month reset bug by reading `Trial.resumes_used` / `downloads_used` / `minutes_used` directly when `source == "trial"`. |
| 9 | High | `backend/app/api/v1/resumes.py` | Moved `quota.consume()` in `export_resume_pdf` / `export_resume_docx` to run *after* bytes are built so failed exports never charge credits. |
| 10 | Test Infra | `backend/app/services/mock_payment_gateway.py`, `backend/tests/test_commerce_audit_suite.py` | Added non-production `MockRazorpayGateway` and 12-test comprehensive commerce audit suite. |
