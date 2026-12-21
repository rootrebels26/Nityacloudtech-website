# Commerce Security and Concurrency Audit

**Date:** 2026-12-21  
**Status:** VERIFIED (Backend Security & Concurrency Suites Passed)

## 1. Security Controls Verified
- **Server-authoritative pricing:** Client-supplied `amount` is ignored; `Order.total_inr` is computed from DB prices + DB coupon rules.
- **Cross-user isolation:** `verify_payment()` and `complete_free_order()` reject orders belonging to another `user_id` (`422`).
- **RBAC enforcement:** Students and Instructors receive `403` on `/api/v1/admin/plans`, `/api/v1/admin/coupons`, `/api/v1/admin/erp/orders/{ref}/refund`, and `/api/v1/admin/ai-products/*`.
- **Course expiry enforcement:** Expired enrollments are blocked from `GET /api/v1/me/courses/{slug}` and `GET /api/v1/courses/{slug}/materials/{id}` (`403`).
- **Webhook & payment idempotency:** Unique `payments.razorpay_payment_id`, unique `webhook_events.event_id`, unique `enrollments.order_item_id`, unique `coupon_redemptions.order_id`.

## 2. Concurrency Controls Verified
- **Coupon `usage_limit` race:** Atomic conditional `UPDATE coupons SET used_count = used_count + 1 WHERE id = :id AND (usage_limit IS NULL OR used_count < usage_limit)` tested with `ThreadPoolExecutor(max_workers=2)` on `usage_limit=1` → 1 `ok`, 1 `Conflict`, `used_count == 1`.
- **Quota balance lock:** `quota.py` serializes balance reservations/consumptions with `_BALANCE_LOCK` + `with_for_update()` + unique `idempotency_key`.
