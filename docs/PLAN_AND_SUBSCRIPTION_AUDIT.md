# Plan and Subscription Audit

## 1. Configured Products
- `RESUME_BUILDER`
- `INTERVIEW_COACH`
- `COMBO`

## 2. Plan Inventory (Verified Against Database & `/api/v1/public/plans`)
| Plan ID | Slug | Name | Price (INR) | Duration | Resume Limit | Interview Minutes | Status | Included Products |
|---|---|---|---|---|---|---|---|---|
| 1 | `resume-starter` | Resume Starter | 100.0 | 30 days | 30 | None | `active` | `RESUME_BUILDER` |
| 2 | `interview-starter` | Interview Starter | 499.0 | 30 days | None | 900 | `active` | `INTERVIEW_COACH` |
| 3 | `career-pro` | Career Pro (Bundle) | 699.0 | 30 days | 50 | 1200 | `active` | `RESUME_BUILDER`, `INTERVIEW_COACH`, `COMBO` |

## 3. Lifecycle & Entitlement Verification
- **Frontend Sync:** `nitya-cloud-tech/src/app/pricing/page.tsx` fetches `/api/v1/public/plans` with `cache: "no-store"`, ensuring pricing cards match the database without hardcoded prices.
- **Purchase & Activation:** Creating an order via `POST /api/v1/orders` snapshots plan price and activates `UserSubscription` + `UserEntitlement` only after `POST /api/v1/payments/verify` or verified Razorpay webhook (`_fulfil_from_webhook`) or `complete-free` for 0-INR orders.
- **Quota & Expiry Enforcement:** Exhausted or expired plans are rejected server-side (`402`/`403`) across AI Resume Builder and AI Interview Coach endpoints.
- **Verification:** Covered by `test_tests_a_b_c_individual_and_combo_plan_purchases` in `tests/test_full_platform_e2e_audit.py` and `tests/test_quota.py` + `tests/test_entitlements_and_admin_unlimited.py`.
