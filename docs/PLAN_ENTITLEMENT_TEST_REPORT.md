# Plan & Entitlement Test Report

**Test Suite:** `backend/tests/test_resume_entitlement_and_e2e_audit.py` + `backend/tests/test_commerce_audit_suite.py`  
**Result:** **14 / 14 passed** (2/2 in `test_resume_entitlement_and_e2e_audit.py`, 12/12 in `test_commerce_audit_suite.py`)

## Verified Scenarios
- **No Plan / Inactive:** `/resumes/studio/parse` and `/resumes/import` return `402 QUOTA_EXCEEDED` before extraction or AI calls execute.
- **Scenario A (Active Plan):** `resume_limit=2` permits `/studio/parse` (`remaining: 1`) and `/studio/generate-summary` (`remaining: 0`).
- **Scenario B (Exhausted Plan):** All 10 restricted routes (`/studio/parse`, `/import`, `/{id}/generate`, `/{id}/optimize`, `/studio/improve-bullet`, `/studio/review`, `/studio/tailor`, `/studio/ats`, `/studio/smart-condense`, `/studio/suggest-roles`) return `402 QUOTA_EXCEEDED`. `GET /resumes` and `GET /resumes/usage/summary` remain `200 OK`.
- **Scenario E (Admin-Granted Credits):** Adding an `EntitlementGrant` (`quantity=1`) restores `/studio/parse` (`200 OK`) and deducts atomically via `finalize_reservation`.
- **Scenario C (Expired Plan):** Expired `Subscription` (`current_period_end < now`) is rejected with `402` on `/export/pdf` and `/export/docx`.
- **Scenario D (Renewed/Purchased Plan):** Restored `Subscription` enables `GET /export/pdf` (`%PDF-`) and `GET /export/docx` (`PK\x03\x04`).
- **Scenario G (Failure Refund):** Corrupted PDF (`422`) releases `UsageReservation` and deducts `0` credits.
- **Scenario H (Concurrency):** Two simultaneous `/studio/parse` requests with `1` credit remaining yield `[200, 402]` — zero double-deduction or bypass.
- **Scenario F (Isolation):** Cross-user `GET`, `GET /source`, `GET /export/pdf`, `DELETE` return `404`.
