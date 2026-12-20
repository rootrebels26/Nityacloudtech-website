# ATS Scoring Validation Report

**Date:** 2026-12-20  
**Module:** `backend/app/services/resume_studio/ats_service.py` (`analyze_ats_compatibility`)  
**Disclaimer:** This is a **heuristic** compatibility estimator, not an official score from any commercial employer ATS.

## Executed Ground-Truth Validation Results
Target JD: *Backend Engineer (`Python, FastAPI, MySQL, Redis, Docker, REST APIs, pytest`, microservices, SQL optimization)*

| Test Case | `compatibility_score` | Expected Behavior | Result |
| :--- | :---: | :--- | :---: |
| **Strong Backend Engineer** | **`93`** | High match score | **PASS** |
| **Keyword-Stuffed (+8 irrelevant skills: Baking, Pottery, Surfing, Gardening, Origami, Calligraphy, Knitting, Juggling)** | **`93`** | Must NOT inflate score | **PASS (`+0` inflation)** |
| **Missing All Mandatory Skills (`Photoshop, Illustrator` only)** | **`80`** | Must rank strictly below strong match | **PASS (`-13` penalty)** |

## Output Keys Verified
`compatibility_score`, `readability_score`, `keyword_score`, `formatting_score`, `matched_keywords`, `missing_keywords`, `section_feedback`, `critical_issues`, `recommendations`, `is_ats_friendly`, `detailed_checks`.

## Calibration Finding (P2 Improvement Opportunity)
- While ranking is correct (`93 > 80`) and keyword stuffing causes **`0` inflation**, a resume missing *all* 7 mandatory backend skills still scored `80` because structural/formatting/contact checks dominate `compatibility_score`. Weighting `keyword_score` more strongly when a JD is supplied would sharpen discrimination on weak matches.
