# AI Resume Builder — Architecture & Codebase Audit

**Audit Date:** 2026-12-22

## 1. End-to-End Architecture Map
`User → Next.js UI (/dashboard/ai-resume-builder/page.tsx) → /api/user/proxy/resumes/* → FastAPI (resumes.py & resume_studio.py) → get_current_user → quota.py (resolve_entitlement / reserve_usage / finalize_reservation / release_reservation) → unified_extractor.py / ai_service.py / resume_optimizer.py / ats_service.py → SQLite/MySQL (ResumeDocument, Subscription, Trial, EntitlementGrant, UsageCounter, UsageRecord, UsageReservation) → ResumeSectionEditor & A4PageSheet → PDF/DOCX Export`

## 2. Critical Gaps Discovered (Before Fixes)
1. **`_studio_precheck` Entitlement Bypass (`resume_studio.py`):** Returned `False` instead of raising `402 QuotaExceeded` when a user had no active plan/policy, allowing unsubscribed or expired users to call `/improve-bullet`, `/improve-project`, `/review`, `/tailor`, and `/generate-summary` for free.
2. **Unprotected Extraction Endpoints (`resume_studio.py` `/parse`, `resumes.py` `/import`):** Both extraction endpoints lacked quota reservation/enforcement, allowing exhausted or expired users to run extraction and AI/OCR calls unlimited times.
3. **Unprotected Studio Tools (`/ats`, `/smart-condense`, `/suggest-roles`):** Lacked `quota.check_available` checks.
4. **Export Download Bypass (`resumes.py` `/export/pdf`, `/export/docx`):** `should_charge` evaluated to `False` when `ent.source == "none"`, allowing unsubscribed/expired users to download PDF/DOCX files.
5. **Concurrency Race & Reservation Double-Count (`resumes.py`, `quota.py`):** `/generate` and `/optimize` checked quota before the AI call and consumed after without `reserve_usage`. Additionally, `quota.finalize_reservation` did not call `db.flush()` after setting `res.status = RES_FINALIZED`, causing `consume()` -> `_reserved_quantity()` to double-count the active reservation and falsely reject valid top-up grants.
6. **Missing Plan-Exhausted UI (`ai-resume-builder/page.tsx`):** Did not fetch `/resumes/usage/summary`, display remaining credits/expiry, or render a plan-exhausted upgrade banner on `402`.
