# Self-Paced Course Audit

**Date:** 2026-12-22  
**Status:** FIXED AND RETESTED (Creation, Editing, Syllabus, Sections, Lessons, PDF, Pricing, Validity, Student Purchase & Access) | NOT IMPLEMENTED (Per-Lesson Completion Progress Persistence)

## 1. Verified Capabilities
- Admin can create `type="self_paced"` courses in draft or published status via `POST /api/v1/admin/courses` and `AdminCoursesPage`.
- Draft courses are blocked from student purchase (`422`) until published.
- Structured syllabus items (`CourseSyllabusItem`), roadmap phases (`roadmap_json`), sections (`CourseClass`), lessons (`ClassResource`), and PDFs (`CourseMaterial`) are supported end-to-end.
- Unsafe `Course.type` conversion is blocked (`422`) while active enrollments exist.
- Student purchase via `MockRazorpayGateway` grants `Enrollment` with snapshotted `access_expires_at`, unlocking `GET /api/v1/me/courses/{slug}` and protected PDF downloads.

## 2. Missing Capability
- **Per-Lesson Completion Progress:** There is no `lesson_progress` database model or endpoint for students to mark individual lessons complete and persist resume position.
