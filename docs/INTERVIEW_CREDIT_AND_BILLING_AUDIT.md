# Interview Credit & Billing Audit

- **Engine:** `backend/app/services/quota.py` (single authoritative server-side ledger — no duplicate credit system).
- **Verified Capabilities:**
  - Separate entitlement resolution for subscription plan, trial, free mode, admin-granted bonus buckets, and admin unlimited accounts.
  - Reservation (`reserve_usage`), final settlement (`finalize_reservation`), and release (`release_reservation`) with idempotency keys preventing double deductions.
  - Strict separation of `is_admin_unlimited_user(user)` so ordinary students never receive unlimited quotas.
  - Payment webhook signature verification & idempotent crediting verified in `tests/test_payments.py`, `tests/test_webhook.py`, `tests/test_cost_and_billing.py`, and `tests/test_entitlements_and_admin_unlimited.py`.
