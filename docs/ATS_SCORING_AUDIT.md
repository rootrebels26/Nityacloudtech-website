# ATS Scoring Engine Audit

**Date:** 2026-12-20  
**Scope:** Existing heuristic ATS & job-matching implementation in `backend/app/services/resume_studio/` and `backend/app/services/resume/`.

## Summary
- Scoring is **deterministic and heuristic** (based on contact completeness, section presence, keyword/skill alignment, formatting, and readability checks) — it is explicitly **not** an external employer ATS guarantee.
- Both AI Resume Builder and AI Interview Coach share the same canonical v2.0.0 extracted profile (`unified_extractor.py`), ensuring ATS analysis sees the exact same projects, skills, experience, and dates the user reviews and exports.

## Verified Strengths
- Transparent missing-section and contact-gap checks.
- No hallucinated keywords/skills silently added to extracted profiles (`_enrich_profile_with_llm` strictly grounds extracted skills/projects against `raw_text`).
- Offline-safe: works deterministically even when remote AI endpoints are unreachable.

## Recommended Future Improvements (P2/P3)
- Surface explicit category-by-category score breakdown tooltips (e.g., keyword alignment, skills, structure, readability, completeness) in the frontend ATS drawer.
- Add automated unit tests covering ATS delta assertions (adding a matching keyword strictly increases keyword score; removing a core section decreases completeness score).
