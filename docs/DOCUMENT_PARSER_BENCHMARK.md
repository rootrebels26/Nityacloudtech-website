# Document Parser Benchmark

**Date:** 2026-12-21  
**Source Data:** `backend/tests/fixtures/real_world_resumes/benchmark_results_phase4.json` (108 documents: `8` real public GitHub PDFs + `100` synthetic realistic fixtures).

| Metric | Phase 1 Baseline | Phase 4 Verified (Existing Stack) |
|---|---:|---:|
| Overall Pass (108 docs) | 41 / 108 (38.0%) | **103 / 108 (95.4%)** |
| Real Public PDFs (n=8) | 2 / 8 (25.0%)* | **8 / 8 (100.0%)** |
| Negative / Security Rejection (n=6) | 5 / 6 (83.3%) | **6 / 6 (100.0%)** |
| Experience Recall (n=94) | 44.7% | **97.9%** |
| Education Recall (n=94) | 35.1% | **97.9%** |
| Skills Recall (n=94) | 76.4% | **100.0%** |
| Project Recall (n=94) | 62.8% | **96.8%** |
| Email / Phone / Name Accuracy | 96.8% / 96.8% / 88.3% | **100% / 100% / 97.9%** |
| 3-Column PDFs (n=6) | 1 / 6 (16.7%) | **6 / 6 (100.0%)** |
| Hallucinations / Duplicate Projects | 0 / 0 | **0 / 0** |
| Avg / P95 / Max Latency | 590.7 / 3,024 ms | **528.2 / 3,131.2 / 6,745.7 ms** |

**Note on external parsers (Docling, Marker, PaddleOCR):** Not installed locally (cannot run on 512 MB CPU tier). Existing stack already exceeds `95%` on verified fixtures at `528 ms` avg with zero GPU.
