# Combo Plan Audit (`career-pro`)

## 1. Configured Combo Plan
- **Plan:** `career-pro` (`Career Pro (Bundle)`, ID `3`)
- **Price:** ₹699.00 (`active`, 30-day validity)
- **Included Products:** `RESUME_BUILDER`, `INTERVIEW_COACH`, `COMBO`
- **Quotas Granted:** `resume_limit = 50`, `interview_minutes = 1200`

## 2. Activation & Transaction Integrity
- **Single Order, Single Payment:** Checkout creates one `Order` and one `OrderItem` referencing `career-pro`.
- **Atomic Fulfilment:** `fulfil_order` in `app/services/billing.py` calls `_grant_plan_entitlement`, which activates entitlements for all products included in the plan within the same database transaction.
- **Idempotency:** Duplicate `payments/verify` or duplicate webhook delivery for an already-`paid` order is a no-op and does not double-credit `resume_limit` or `interview_minutes`.
- **Verification:** Verified in `test_tests_a_b_c_individual_and_combo_plan_purchases` (`tests/test_full_platform_e2e_audit.py`), confirming both Resume Builder and Interview Coach quotas are activated after a single verified purchase and not duplicated on replay.
