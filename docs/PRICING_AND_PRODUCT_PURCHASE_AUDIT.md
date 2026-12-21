# Pricing and Product Purchase Audit

**Date:** 2026-12-21  
**Status:** VERIFIED (Backend API + DB + Price-Snapshot Isolation)

## 1. Admin Pricing Controls
- **LMS Courses (`backend/app/api/v1/admin_courses.py`):**
  - `POST /api/v1/admin/courses`, `PATCH /api/v1/admin/courses/{course_id}`: configures `price_inr` (`ge=0`), `discounted_price_inr` (`ge=0`), `sale_starts_at`, `sale_ends_at`, `validity_days`, `validity_months`, `status`.
  - `POST /api/v1/admin/courses/{course_id}/make-free` and `/restore-price`: toggles `is_free_override` with full `AdminActivityLog` audit trail.
- **AI Product Plans (`backend/app/api/v1/admin.py`):**
  - `POST /api/v1/admin/plans`, `PATCH /api/v1/admin/plans/{plan_id}`, `POST /api/v1/admin/plans/{plan_id}/archive`: configures `price_inr`, `promo_price_inr`, `billing_period`, `validity_days`, `resume_limit`, `interview_minutes`, `daily_interview_minutes`, `trial_*`, `products`, `status`.
- **AI Product Policies (`backend/app/api/v1/admin_entitlements.py`):**
  - `PATCH /api/v1/admin/ai-products/policies/{product_code}`: switches `paid`, `free_trial`, `free_for_eligible`, `free_for_all`, `temporarily_free`, `disabled`.

## 2. Server-Authoritative Pricing & Snapshot Policy
- `OrderCreateRequest` in `checkout.py` accepts only `course_slugs`, `course_type`, `plan_slug`, `coupon_code`, and optional `customer`. Any client-supplied `amount` or `price` is ignored.
- `create_pending_order()` snapshots `unit_price_inr` and `line_total_inr` into `OrderItem`, and `subtotal_inr`, `discount_inr`, `total_inr` into `Order`.
- **Price-change isolation verified:** Updating a course's `price_inr` from ₹1,999 to ₹4,999 after an order is created does **not** alter the open order's ₹1,999 snapshot or existing entitlements.
- **Zero-price catalog items fixed:** `complete_free_order()` now supports Rs.0 free catalog items (`source="free_checkout"`) in addition to 100%-coupon orders (`source="coupon_free"`).
