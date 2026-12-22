# Course PDF and Video Management Audit

**Date:** 2026-12-22  
**Status:** FIXED AND RETESTED (PDF Upload/Patch/Expiry) | SIMULATED (Bunny Stream API) | BLOCKED (Live Bunny Credentials)

## 1. PDF & Document Management (`admin_courses.py`)
- `POST /api/v1/admin/courses/{id}/materials`: validates extension (`.pdf`, `.png`, `.jpg`, `.jpeg`, `.webp`), non-empty bytes, `MAX_UPLOAD_MB` (10 MB), and file magic bytes (`%PDF-`), sanitizes filename, and stores under `UPLOAD_DIR/materials/`.
- `PATCH /api/v1/admin/courses/{id}/materials/{mid}` (added): updates `title`, `description`, `is_public`, `sort_order`.
- `DELETE /api/v1/admin/courses/{id}/materials/{mid}`: removes stored file safely and deletes DB row.
- `GET /api/v1/courses/{slug}/materials/{mid}`: enforces active, unexpired enrollment (`access_expires_at > utcnow()`), rejecting unauthorized/expired callers with `403`.

## 2. Video Management
- `POST /api/v1/admin/courses/{id}/videos/bunny/init` & `GET /api/v1/admin/courses/{id}/videos/bunny/{video_id}`: fail cleanly with `503` when `BUNNY_STREAM_LIBRARY_ID`/`BUNNY_STREAM_API_KEY` are empty; tested with mocked `httpx.Client`.
- Existing `ClassResource(type="recording")` + `bunnyStream.ts` supports Bunny Stream embed URLs, Google Drive previews, and direct `.mp4/.webm` URLs with encrypted storage at rest.
