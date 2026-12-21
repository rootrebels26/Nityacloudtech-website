# Phase 5 — Benchmark Integrity Audit

**Reproduced Run:** `backend/tests/fixtures/real_world_resumes/benchmark_results_phase5.json` (`2026-12-21`)  
**Previous Run:** `benchmark_results_phase4.json`

| Metric | Phase 4 Reported | Phase 5 Reproduced | Delta |
|---|---:|---:|---:|
| Overall Pass (108 docs) | 103 / 108 (95.4%) | **103 / 108 (95.4%)** | **0 (exact match)** |
| Real Public PDFs (n=8) | 8 / 8 (100.0%) | **8 / 8 (100.0%)** | **0** |
| Negative / Security (n=6) | 6 / 6 (100.0%) | **6 / 6 (100.0%)** | **0** |
| Experience / Education / Skills / Projects | 97.9% / 97.9% / 100% / 96.8% | **97.9% / 97.9% / 100% / 96.8%** | **0** |
| Hallucinations / Duplicate Projects | 0 / 0 | **0 / 0** | **0** |
| Avg / P95 / Max Latency | 528.2 / 3,131.2 / 6,745.7 ms | **537.9 / 3,664.4 / 4,922.8 ms** | **+9.7 ms avg** (IR + KG + Quality) |

**Status:** **Verified.** Zero ground-truth modifications made during Phase 5.
