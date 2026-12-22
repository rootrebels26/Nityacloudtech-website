# Admin Course Management System Audit

**Date:** 2026-12-22  
**Stack:** Next.js 16 (`nitya-cloud-tech/`) + FastAPI (`backend/`) + SQLAlchemy (MySQL 8 / SQLite)

## 1. Existing Architecture & Key Files
- **Admin Course List & Creation UI:** `nitya-cloud-tech/src/app/admin/(dashboard)/courses/page.tsx`
- **Admin Course Room & Editor UI:** `nitya-cloud-tech/src/app/admin/(dashboard)/courses/[id]/page.tsx`
- **Video Player & Bunny Parser:** `nitya-cloud-tech/src/lib/bunnyStream.ts`, `CourseVideoPlayer.tsx`, `UdemyCoursePlayer.tsx`
- **Student Course Dashboard & Room:** `nitya-cloud-tech/src/app/dashboard/courses/page.tsx`, `nitya-cloud-tech/src/app/dashboard/courses/[slug]/page.tsx`
- **Backend Course & Material API:** `backend/app/api/v1/admin_courses.py`
- **Backend LMS Batch/Assignment/Order API:** `backend/app/api/v1/lms.py`
- **Backend Student Room & Enrollment API:** `backend/app/api/v1/student.py`
- **Backend Admin User/Enrollment API:** `backend/app/api/v1/admin.py`
- **Backend Models:** `backend/app/models/catalog.py`, `backend/app/models/room.py`, `backend/app/models/lms.py`, `backend/app/models/commerce.py`

## 2. Gaps & Defects Found
1. **`self_paced` course type missing** from backend `CourseUpsert.type`, `checkout.py` (`OrderCreateRequest`, `PlanCouponPreviewRequest`), and `AdminCoursesPage` (previously `recorded` was labeled "Self-Paced Tracks"). **Fixed.**
2. **Unsafe `Course.type` mutation** allowed even when active enrollments existed. **Fixed.**
3. **Workshop capacity (`seats_total`/`seats_available`), `enrollment_open`, registration window (`sale_starts_at`/`sale_ends_at`), and duplicate active enrollment** were not enforced in `billing.py`. **Fixed.**
4. **Course material metadata update (`PATCH /admin/courses/{id}/materials/{mid}`)** was missing. **Fixed.**
5. **Bunny Stream upload/status endpoints** were missing from `admin_courses.py` (only URL parsing in `bunnyStream.ts` existed). **Added safe `init` + `status` endpoints returning `503` when credentials are unconfigured.**
6. **Admin Course Room UI (`courses/[id]/page.tsx`)** lacked `validity_months` and Workshop schedule/seat fields (`start_date`, `end_date`, `seats_total`, `seats_available`, `enrollment_open`, `zoom_meeting_link`). **Fixed.**
7. **Self-paced lesson completion tracking (`lesson_progress`)** does not exist in `lms.py` or `student.py`. **Documented as NOT IMPLEMENTED.**
