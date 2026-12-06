# ENTITLEMENTS, QUOTAS & AI ACCESS CONTROL — Nitya CloudTech

This document describes the server-authoritative quota, trial, free-mode, and grant ledger implemented in `backend/app/services/quota.py`, `backend/app/services/entitlement_service.py`, `backend/app/models/billing.py`, and `backend/app/models/entitlement.py`.

---

## 1. Role Entitlement Rules

| Role | AI Resume Builder | AI Interview Coach | Deductions / Balance Tracking |
| --- | --- | --- | --- |
| `SUPER_ADMIN`, `ADMIN` | **Unlimited** (`is_admin_unlimited=true`) | **Unlimited** (`is_admin_unlimited=true`) | Zero quota deductions; analytics recorded under `event_type="admin_unlimited"` (`quantity=0`) |
| `INSTRUCTOR` | Treated as standard buyer/grant holder | Treated as standard buyer/grant holder | Must hold paid subscription, trial, free mode, or admin grant |
| `USER` (Student) | Metered against active plan, trial, free policy, or grants | Metered in minutes against active plan, trial, free policy, or grants | Deducted atomically inside database transactions |

---

## 2. Entitlement Resolution Order (`resolve_entitlement`)

1. **Admin Unlimited (`SUPER_ADMIN` / `ADMIN`):** Always allowed (`source="admin_unlimited"`), bypasses disabled flags, purchase requirements, trial limits, and export caps.
2. **Product Disabled Check (`ProductPolicy.access_mode == "disabled"`):** Blocks non-admin access with `402/403 QuotaExceeded`.
3. **Free Access Modes (`ProductPolicy`):**
   - `free_for_all`: Available to any authenticated user without quota deduction.
   - `temporarily_free`: Active while `free_starts_at <= now < free_ends_at`. When `free_ends_at <= now`, `quota.get_policy()` automatically reverts `access_mode` back to `previous_access_mode` (`"paid"` or `"free_trial"`) without modifying existing subscription plan prices.
   - `free_for_eligible`: Available when user satisfies `eligible_rule` (default: active course `Enrollment`).
4. **Paid Subscription (`Subscription`):** Covers single product or `COMBO`.
5. **Free Trial (`Trial`):** Enforced per-user uniqueness unless overridden by policy/admin. Tracks `resumes_granted`, `downloads_granted`, and `minutes_granted`. Can be paused/enabled per product via `ProductPolicy`.
6. **Manual Entitlement Grants (`EntitlementGrant`):** Admin-issued extra credits/minutes (`resume_generated`, `resume_download`, `interview_minute`) with mandatory audit reason, optional `expires_at`, and revocable flag. Consumed FIFO by earliest expiry once base allowance is exhausted.

---

## 3. Immutable Ledger & Concurrency Protection

- **Immutable Usage Ledger (`usage_records`):** Appends typed events (`purchase`, `trial_grant`, `admin_grant`, `usage_deduction`, `refund`, `expiry`, `revocation`, `free_policy_grant`, `adjustment`, `correction`, `admin_unlimited`) with `idempotency_key` unique per user `(user_id, idempotency_key)`.
- **Two-Phase Reservations (`usage_reservations`):** `reserve_usage` -> `finalize_reservation` / `release_reservation` guarded by `_BALANCE_LOCK` and `SELECT ... FOR UPDATE`, preventing negative balances and double deductions under concurrent requests.
- **Endpoints:**
  - Student: `GET /api/v1/me/usage`, `GET /api/v1/me/entitlements`, `POST /api/v1/me/trial`, `POST /api/v1/resumes/studio/export-authorize`
  - Admin-only (`require_admin`): `GET/PATCH /api/v1/admin/ai-products/policies`, `GET /balances`, `POST /grants`, `POST /grants/{id}/revoke`, `POST /trials/grant`, `POST /trials/{id}/revoke`, `GET /ledger`
  - UI: `/admin/ai-products` and `/dashboard/billing`
