# Workshop Course Audit

**Date:** 2026-12-22  
**Status:** FIXED AND RETESTED

## 1. Admin Controls Verified
- Admin can create/edit `type="workshop"` courses with `start_date`, `end_date`, `seats_total`, `seats_available`, `enrollment_open`, `zoom_meeting_link`, `sale_starts_at`, `sale_ends_at`, pricing, and validity.
- Exposed in `nitya-cloud-tech/src/app/admin/(dashboard)/courses/[id]/page.tsx`.

## 2. Enforcements Added & Verified (`billing.py`)
- `price_courses()` now enforces `enrollment_open` for `workshop` (not just `live`), `sale_starts_at`/`sale_ends_at` registration windows, and `seats_available > 0` when `seats_total` is set.
- `create_pending_order()` rejects duplicate active enrollment for the same logged-in student (`422`).
- `_grant_course_entitlements()` decrements `Course.seats_available` on confirmed enrollment.
- Verified in `test_c_workshop_seats_duplicate_and_closed_enforcement`.
