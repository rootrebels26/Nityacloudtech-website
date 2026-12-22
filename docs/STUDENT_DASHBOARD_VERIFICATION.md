# Student Dashboard Verification

## 1. Student Portal Endpoints (`/api/v1/me/*`)
- **Enrolled Courses (`/api/v1/me/courses` & `/api/v1/me/courses/{slug}`):** Returns active enrollments; expired courses (`access_expires_at <= utcnow()`) are hidden from active access and return `403 Forbidden` when requesting course materials or room endpoints.
- **Course Room & Materials:** Enforces enrollment and validity via `app/services/course_access.py` (`find_purchased_course`, `find_room_course`).
- **Entitlements & Usage:** Reflects remaining Resume Builder credits/downloads and Interview Coach minutes from active subscriptions and admin grants.
- **Pricing Page Sync:** Fixed `nitya-cloud-tech/src/app/pricing/page.tsx` empty-plans fallback link from removed `/programs/live` to `/courses`.

## 2. Verification
- Covered by `tests/test_student.py`, `tests/test_batches_lms_and_chat_security.py`, `tests/test_commerce_audit_suite.py`, `tests/test_full_platform_e2e_audit.py`, and frontend `npx tsc --noEmit` (`0` errors).
