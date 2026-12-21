# AI Interview Coach Minute Billing Audit

**Date:** 2026-12-21  
**Status:** FIXED AND RETESTED

## 1. Billing Model (`backend/app/api/v1/interviews.py`)
- Server-authoritative active time tracking via `_elapsed_minutes()` (excludes paused spans, long idle gaps, and initial grace window `DEFAULT_GRACE_SECONDS`).
- `_charge()` locks the `InterviewSession` row (`with_for_update()`), computes `delta = target - locked.minutes_billed`, and calls `quota.consume(db, user, PRODUCT_INTERVIEW, METRIC_MINUTE, delta, commit=False)`.
- Double `POST /finish` is idempotent: returns cached `report_json` with `0` extra minutes billed.

## 2. Defects Found & Fixed
1. **Trial Cross-Month Reset (`quota.py`):** Fixed so `Trial.minutes_used` is authoritative across month boundaries.
2. **Full Refund Subscription Revocation (`admin_erp.py`):** Fixed so full refund revokes active `Subscription` (`status="revoked"`).

## 3. Remaining Known Limitation
- `start_interview()` calls `quota.check_available(..., 1)` rather than `reserve_usage()`; two simultaneous sessions opened at the exact same millisecond by a user with 1 minute remaining could both start before the first heartbeat/turn bills the 1st minute (though `_charge()` stops the second session with `QuotaExceeded` as soon as it tries to bill).
