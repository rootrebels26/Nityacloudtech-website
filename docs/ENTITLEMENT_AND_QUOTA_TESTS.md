# Entitlement and Quota Tests

## 1. Centralized Entitlement & Quota Enforcement
- **AI Resume Builder:** Credits (`resume_limit`) and downloads are enforced server-side. Exhausted accounts are blocked from extraction, AI review, and export until a valid plan is purchased or an admin courtesy grant is issued.
- **AI Interview Coach:** Interview minutes (`interview_minutes`) are metered server-side. Exhausted or expired accounts cannot start or continue sessions.
- **Combo Plan (`career-pro`):** Activates both `RESUME_BUILDER` (`50` resume credits) and `INTERVIEW_COACH` (`1200` minutes) in a single transaction.
- **Admin Grants:** Admin-granted entitlements are recorded in the ledger and immediately reflected in the student's active quota.

## 2. Automated Test Coverage
- `tests/test_quota.py`
- `tests/test_entitlements_and_admin_unlimited.py`
- `tests/test_resume_entitlement_and_e2e_audit.py`
- `tests/test_full_platform_e2e_audit.py` (`test_tests_a_b_c_individual_and_combo_plan_purchases`)

All entitlement and quota tests passed (`100%`).
