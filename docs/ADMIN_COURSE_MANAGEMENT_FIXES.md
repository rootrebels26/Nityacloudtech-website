# Admin Course Management Fixes Implemented

**Date:** 2026-12-22

| # | Area | Files Modified | Fix Summary |
|---|---|---|---|
| 1 | Self-Paced Course Type | `backend/app/api/v1/admin_courses.py`, `backend/app/api/v1/checkout.py`, `nitya-cloud-tech/src/app/admin/(dashboard)/courses/page.tsx` | Added `self_paced` to `CourseUpsert.type`, `OrderCreateRequest.course_type`, `PlanCouponPreviewRequest.course_type`, and Admin Course creation dropdown (`Self-Paced Course`, `Recorded Course`, `Workshop Course`, `Live Cohort Programs`). |
| 2 | Safe Type Mutation Guard | `backend/app/api/v1/admin_courses.py` | Blocked changing `Course.type` via `PATCH /admin/courses/{id}` while active enrollments exist. |
| 3 | Workshop Seats & Duplicate Guard | `backend/app/services/billing.py` | Enforced `enrollment_open` for `workshop`, `sale_starts_at`/`sale_ends_at` window, `seats_available > 0`, duplicate active enrollment rejection, and atomic decrement of `seats_available` on enrolment. |
| 4 | Material Metadata Update | `backend/app/api/v1/admin_courses.py` | Added `PATCH /api/v1/admin/courses/{course_id}/materials/{material_id}` for renaming, visibility, and sort order. |
| 5 | Bunny Stream Init & Status | `backend/app/api/v1/admin_courses.py` | Added `POST /admin/courses/{id}/videos/bunny/init` and `GET /admin/courses/{id}/videos/bunny/{video_id}` (returns `503` when credentials missing; verified via mocks). |
| 6 | Admin Course UI Controls | `nitya-cloud-tech/src/app/admin/(dashboard)/courses/page.tsx`, `[id]/page.tsx` | Added `validity_months` (1/3/6/12 months) and Workshop schedule/seat fields (`start_date`, `end_date`, `seats_total`, `seats_available`, `enrollment_open`, `zoom_meeting_link`). |
| 7 | E2E Audit Test Suite | `backend/tests/test_admin_lms_management_audit.py` | Added Tests A, B, C, E + RBAC covering all 3 course types, syllabus, PDFs, Bunny mock, workshop seats, manual enrollment & audit logs. |
