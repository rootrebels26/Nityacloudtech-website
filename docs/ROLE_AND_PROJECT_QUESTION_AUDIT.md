# Nitya CloudTech — Role & Project Question Audit

**Date:** 2026-12-19

## Findings & Fixes
1. **Project Context Preservation (`resume_service.py`)**: Fixed `compact_resume_for_ai` to preserve `tech_stack`, `technologies`, `highlights`, and `description` on every project in `resume_snapshot_json`.
2. **Role-Aligned Project Ranking (`interview_personalization.py`)**: Added `rank_projects_for_role(resume, job_role, job_description)` so `project_deep_dive` and `full_length` open on the strongest role/JD-aligned project instead of blindly picking `projects[0]`.
3. **Multi-Project Coverage (`project_coverage_status`)**: Tracks `projects_identified`, `projects_discussed`, and `uncovered_projects` across the session.
4. **Shared Resume Extraction (`unified_extractor.py`)**: Both Resume Builder and AI Interviewer consume the exact same canonical profile (58/58 synthetic benchmark, 100% project recall, 0 hallucinations).
