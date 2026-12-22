# LMS Course Commerce Audit

## 1. Published Course Inventory (Verified Against Database)
| ID | Slug | Type | Price (INR) | Validity (Days) | Status |
|---|---|---|---|---|---|
| 1 | `microsoft-fabric-data-engineer` | `live` | 20500.0 | None (Lifetime) | `published` |
| 2 | `microsoft-fabric` | `recorded` | 11000.0 | None (Lifetime) | `published` |
| 3 | `powerbi` | `recorded` | 9999.0 | None (Lifetime) | `published` |
| 4 | `sql` | `recorded` | 6999.0 | None (Lifetime) | `published` |
| 5 | `test c` | `recorded` | 2000.0 | 30 | `published` |

## 2. Course Types & Access Rules Verified
- **Supported Types:** `self_paced`, `recorded`, `workshop`, `live`.
- **Draft Protection:** `draft` courses cannot be purchased (`422`).
- **Validity / Expiration:** Courses with `validity_days` set `access_expires_at` on `UserCourse`. `app/services/course_access.py` (`find_purchased_course`, `find_room_course`) blocks access with `403 Forbidden` once `access_expires_at <= utcnow()`.
- **Workshop Seat Capacity:** Fixed non-atomic seat decrement in `_grant_course_entitlements` (`app/services/billing.py`) to use atomic conditional `UPDATE ... WHERE seats_available > 0`, returning `409 Conflict` when seats are exhausted.
- **Coupons:** Active coupon `12` (`percent`, `100.0%`, `course` scope). Abandoned orders do not increment `used_count`; `used_count` increments only on order completion (`complete-free` or verified payment).
- **Verification:** `test_tests_d_e_f_g_h_i_j_k_courses_coupons_webhooks_isolation_and_rbac` (`tests/test_full_platform_e2e_audit.py`), `tests/test_admin_lms_management_audit.py`, and `tests/test_commerce_audit_suite.py` all pass.
