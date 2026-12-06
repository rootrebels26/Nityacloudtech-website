# COURSE BATCHES, PERMISSIONS & SECURE GROUP CHAT — Nitya CloudTech

This document records the batch-scoped LMS authorization model and secure group chat file sharing pipeline implemented in `backend/app/services/batch_access.py`, `backend/app/services/chat_service.py`, `backend/app/api/v1/chat_rooms.py`, and `backend/app/api/v1/lms.py`.

---

## 1. Strict Role & Batch Boundaries

- **Admin (`SUPER_ADMIN`, `ADMIN`):**
  - Can view all courses, all batches (`GET /api/v1/lms/batches`), all student rosters, all assignments/submissions, all attendance logs, and all batch chat rooms (`GET /api/v1/chat/rooms`).
  - Admin messages in group chat always retain the real admin's `full_name` and the server-derived `role="admin"` (**Admin** badge).
- **Instructor (`INSTRUCTOR`):**
  - Strictly scoped to courses where `Course.instructor_user_id == user.id` OR batches where `CourseBatch.instructor_user_id == user.id`.
  - Requests to view, announce in, grade, mark attendance for, or open chat rooms belonging to another instructor's batch return `403 Forbidden`.
- **Student (`USER`):**
  - Strictly scoped to batches matching their active `Enrollment.batch_id` (or general course room when enrolled without batch assignment).
  - Cross-batch chat reads, posts, file uploads, attachment downloads, and assignment submissions return `403 Forbidden`.

---

## 2. Batch Group Chat & Private Attachment Security

1. **Batch Isolation (`chat_rooms`):** Each batch receives an isolated room (`course-{id}-batch-{batch_id}`). Client attempts to pass `role` or `is_pinned` as a student are rejected or overridden server-side.
2. **Attachment Validation (`validate_and_store_attachment`):**
   - Rejects blocked extensions (`.exe`, `.bat`, `.cmd`, `.sh`, `.js`, `.html`, `.htm`, `.svg`, `.php`, `.py`, `.dll`, `.jar`, etc.) even if accompanied by spoofed MIME headers.
   - Verifies actual binary signatures:
     - PNG (`\x89PNG\r\n\x1a\n`), JPEG (`\xff\xd8\xff`), WebP (`RIFF....WEBP`)
     - PDF (`%PDF-`)
     - OOXML ZIP (`PK\x03\x04` containing `[Content_Types].xml` and `word/` / `ppt/` / `xl/` for `.docx`, `.pptx`, `.xlsx`)
   - Enforces size cap (`MAX_UPLOAD_MB`, default `10 MB`) and writes files with UUID names inside private `UPLOAD_DIR/chat_attachments/` with SHA-256 checksums.
3. **Authorized Downloads (`GET /api/v1/chat/attachments/{id}/download`):**
   - Re-checks `user_can_access_room()` on every request and serves with `X-Content-Type-Options: nosniff` and `Content-Security-Policy: sandbox` (inline preview permitted only for verified raster images).

---

## 3. Batch LMS Surfaces

- **Admin & Instructor:** `/admin/batches` (`LMS` console: batch roster, pinned announcements, assignment creation & grading, bulk attendance marking) and `/admin/chat`.
- **Student:** `/dashboard/chat`, `/dashboard/assignments`, `/dashboard/attendance`, `/dashboard/notifications`, `/dashboard/certificates`, and `/dashboard/billing`.
