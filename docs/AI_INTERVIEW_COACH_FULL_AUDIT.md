# AI Interview Coach — Full Code-Level Audit

**Date:** 2026-12-21  
**Verdict:** **READY FOR STAGED PRODUCTION** *(Linux VPS RSS + `npm run build` still required on Hostinger KVM 1)*

## Architecture Traced
- **Backend API:** `backend/app/api/v1/interviews.py` (14 routes: `/templates`, `POST ""`, `/{id}/answer`, `/{id}/converse`, `/{id}/hint`, `/{id}/heartbeat`, `/{id}/pause`, `/{id}/resume`, `/{id}/finish`, `GET ""`, `GET /{id}`, `GET /{id}/report`, `POST /analyse-resume`, `POST /transcribe`).
- **Frontend:** `nitya-cloud-tech/src/app/dashboard/interview/`.
- **Quota & Billing Engine:** `backend/app/services/quota.py` (`resolve_entitlement`, `reserve_usage`, `finalize_reservation`, `release_reservation`, `consume`, grant buckets, admin unlimited isolation, trial eligibility, free mode).
- **Extraction Engine:** Unified onto `app.services.resume.unified_extractor.extract_unified_resume_async()`.

## Real Defect Found & Fixed
- **`POST /interviews/analyse-resume` (`backend/app/api/v1/interviews.py:1362`):**
  1. Read `personal.get("full_name")` instead of `data.get("name")` — silently discarding extracted candidate names and always falling back to account `user.full_name`.
  2. Truncated skills to `[:30]` instead of canonical `[:80]`.
  3. Omitted `quality_report`, `ocr_used`, `page_provenance`, `extraction_status`, and `knowledge_graph`.
  - **Fixed** cleanly with full backward compatibility.
