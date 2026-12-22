# Student Course Access Audit

**Date:** 2026-12-22  
**Status:** VERIFIED (Backend APIs & Expiry Enforcement)

## 1. Student Dashboard & Room Endpoints
- `GET /api/v1/me/enrollments` (`student.py`): returns active unexpired enrollments in `items` and expired enrollments in `expired_items` (while preserving `GET /api/v1/lms/me/orders` financial history).
- `GET /api/v1/me/courses/{slug}`: uses `course_access.find_room_course()` to enforce active, unexpired enrollment (`403` if unpurchased, revoked, or expired).
- `GET /api/v1/courses/{slug}/materials/{material_id}`: enforces active, unexpired enrollment (`access_expires_at > utcnow()`).
- Draft courses are rejected at checkout (`422`); archived courses are rejected in `find_room_course()` (`404`).
