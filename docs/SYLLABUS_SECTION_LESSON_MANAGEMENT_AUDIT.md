# Syllabus, Section, and Lesson Management Audit

**Date:** 2026-12-22  
**Status:** VERIFIED

## 1. Architecture
- **Course-level Syllabus:** `Course.roadmap_json` / `curriculum_json` (phase-by-phase editor in `courses/[id]/page.tsx`) + `Course.syllabus_path` (PDF upload & preview) + `CourseSyllabusItem` (`GET/POST/PATCH/DELETE /admin/courses/{id}/syllabus/items` & `/reorder`).
- **Sections & Lessons:** `CourseClass` (topic/section with `starts_at`, `meet_link`, `visibility_from`) → `ClassResource` (video/recording, PDF, document, notes, assignment, link with encrypted URLs and `visibility_from`).
- **Relationships:** All `CourseSyllabusItem`, `CourseClass`, `ClassResource`, and `CourseMaterial` rows are foreign-keyed to `Course.id` (and scoped by `_manageable()`).

## 2. Verified Operations
- Adding, updating, and reordering `CourseSyllabusItem` rows (`test_a_self_paced_course_full_lifecycle`).
- Creating 3 `CourseClass` sections and attaching `ClassResource` lessons, visible to enrolled students in `GET /api/v1/me/courses/{slug}`.
