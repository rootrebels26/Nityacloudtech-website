# Interview Coach Extraction Integration

**Date:** 2026-12-21 · Product: AI Interview Coach.

## Data flow (verified)

```
POST /api/v1/interviews/analyse-resume   (9 formats; same _detect_universal_kind as Resume Builder)
  → extract_unified_resume(_async)       (SHARED canonical engine — identical to Resume Builder)
  → resume_service.compact_resume_for_ai(snapshot)  → InterviewSession.resume_snapshot_json
  → interview prompt generation         (evidence-grounded)
  → interview report                    (two-layer: deterministic + model)
```

**One engine, two products** — verified: `resumes.py`, `resume_studio.py`, and `interviews.py` all import `extract_unified_resume` / `_detect_universal_kind` from `app.services.resume.unified_extractor` (asserted in `test_real_world_extraction.py`).

## Candidate context the Coach receives (Stage E enrichment)

`compact_resume_for_ai` snapshot now carries:
- name, target_role, summary, skills[:50]
- **experience[]**: title, company, duration, **employment_type, start_date, end_date** (new), bullets[:8]
- **projects[]**: name, **repo_url, live_url** (new), tech_stack[:16], bullets[:6]
- **education[]**: passed through wholesale → **degree, institution, year, CGPA/GPA preserved** (new — previously dropped)
- certifications[:10]

## Evidence-grounded question generation (verified)

- `resume_context_block(resume, focus_query)` injects candidate facts into prompts: name/role, top skills, projects (name + first bullet), experience (title @ company + bullet).
- With `focus_query`, BM25 `retrieve_resume_evidence` appends `Relevant Evidence: [section p.page] text` — **questions quote real resume content with page provenance**.
- Deterministic generators: `rank_projects_for_role` (role/JD token overlap ×12, tech bonus ×3, bullet bonus ×2), `first_project_question` (opens with the top project, focus = architecture/trade-offs/failure modes), `mode_opening_question` (per interview mode).
- Example behavior (mission §9): a resume mentioning a Flask+SQLite parking app yields questions about its architecture, database relationships, and implementation decisions — because the project's tech_stack and bullets are in the snapshot. Questions about unsupported technologies only arise when the role/JD independently justifies them (JD is a separate prompt input).

## Report distinction (verified — mission §9 requirement)

`build_deep_report` is explicitly two-layer:
1. **Deterministic layer** (always correct, works provider-down): per-question reviews, six-factor facets (technical 25 / relevance 20 / clarity 15 / problem-solving 15 / practical examples 15 / structure 10), average_score, answered/unanswered counts, readiness label, **evidence_trail** (seq/category/question/answer excerpt/score — quotes what the candidate actually said).
2. **Model layer** (best-effort, cached 1h, degrades gracefully): summary, strengths, focus areas, technical gaps, **resume_relevance** (model-synthesized linkage of answers to resume), learning recommendations, practice questions.

`validate_report_consistency` cross-checks report counts/averages against the real transcript.

**Vocal confidence from text-only answers**: the scoring path is text-answer based (`score_rubric` on text responses); no vocal-confidence derivation exists in the code paths inspected (anti-pity zeroing + clamping verified in `test_conversational_interview.py`).

## Resume/JD matching & unsupported claims

- `resume_service.ats_analysis` + `local_ats_score` compare resume vs JD (deterministic + AI paths).
- `interview_personalization.candidate_followup` folds the candidate's concrete terms into follow-ups (evidence-grounded).
- `project_coverage_status` tracks discussed vs uncovered projects — detects when candidate claims aren't probed.

## Regression protection

```powershell
cd backend
.\venv\Scripts\python.exe -m pytest tests/test_conversational_interview.py tests/test_evidence_retriever.py tests/test_resume_studio_intelligence.py -q
```
All pass. The Stage E snapshot change is additive (new keys); existing consumers read by key and are unaffected.