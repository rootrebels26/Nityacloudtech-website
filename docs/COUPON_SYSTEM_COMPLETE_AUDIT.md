# Coupon System Complete Audit

**Date:** 2026-12-21  
**Status:** FIXED AND RETESTED

## 1. Admin Coupon Endpoints (`backend/app/api/v1/admin_content.py`)
- `GET /api/v1/admin/coupons`
- `POST /api/v1/admin/coupons` (`plans.write` permission)
- `PATCH /api/v1/admin/coupons/{coupon_id}`
- `DELETE /api/v1/admin/coupons/{coupon_id}` (deactivates `is_active=False`, preserving redemption audit history)
- `GET /api/v1/admin/coupons/{coupon_id}/analytics`

## 2. Defects Found & Fixed
1. **Plan Coupon Preview Crash (`checkout.py:95`):** `SubscriptionPlan.is_active` did not exist (the column is `SubscriptionPlan.status == "active"`). **Fixed.**
2. **`product_code` Ignored (`billing.py::_validate_coupon`):** Coupons with `product_code` set were accepted on courses and unrelated AI products. **Fixed** to verify `plan_id` and `plan.product_codes` (including `COMBO`).
3. **Course/Plan Scope Edge Case:** `scope="course"` with `course_id=None` did not reject plan-only orders, and vice versa. **Fixed.**
4. **Guest `per_user_limit` Bypass:** Guest buyers were not checked against `CouponRedemption.email_hash`. **Fixed.**
5. **Concurrent Over-Redemption Race:** `coupon.used_count += 1` was non-atomic. **Fixed** with conditional atomic `UPDATE coupons SET used_count = used_count + 1 WHERE id = :id AND (usage_limit IS NULL OR used_count < usage_limit)`.

## 3. Validation Matrix Verified
- Lowercase/whitespace normalization (`"  plan20 "` → `"PLAN20"`): **VERIFIED**
- Expired, not-yet-active, disabled, nonexistent, below `min_order_inr`, wrong product/course/plan: **VERIFIED (Rejected)**
- `max_discount_inr` cap & non-negative total (`discount <= subtotal`): **VERIFIED**
- Abandoned checkout does not consume `used_count`: **VERIFIED**
- Concurrent 2-thread race on `usage_limit=1`: **VERIFIED (`1 ok, 1 conflict, used_count=1`)**
