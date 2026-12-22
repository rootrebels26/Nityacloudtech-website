# Recorded Course Audit

**Date:** 2026-12-22  
**Status:** VERIFIED (URL/Embed Playback, Auth Gating, Expiry) | SIMULATED (Bunny Stream API via Mock) | BLOCKED (Live Bunny Stream Credentials Missing)

## 1. Verified Capabilities
- Admin can create and edit `type="recorded"` courses, attach encrypted Drive links (`recording_drive_link_enc`), add `CourseClass` + `ClassResource(type="recording")` video lectures, and upload PDF notes.
- `UdemyCoursePlayer.tsx` and `CourseVideoPlayer.tsx` render Bunny Stream embed URLs (`iframe.mediadelivery.net`), direct `.mp4/.webm/.ogg` URLs, and Google Drive previews via `bunnyStream.ts`.
- Unauthorized and expired students are strictly rejected (`403`) from `GET /api/v1/me/courses/{slug}` and `GET /api/v1/courses/{slug}/materials/{id}`.

## 2. Bunny Stream Integration Status
- `BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_API_KEY`, and `BUNNY_STREAM_CDN_HOST` are empty in `backend/.env`.
- `POST /api/v1/admin/courses/{id}/videos/bunny/init` and `GET /api/v1/admin/courses/{id}/videos/bunny/{video_id}` return `503 ProviderUnavailable` when unconfigured, and were verified with mocked `httpx.Client` responses.
