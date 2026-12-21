# Phase 5 — Security, Failure Handling & Performance Benchmark

## Measured Concurrency & Memory (`backend/scripts/run_phase5_load_test.py`)
Configured limit: `MAX_CONCURRENT_EXTRACTIONS = 2` (asyncio semaphore inside `unified_extractor.py`).

| Concurrency | Wall Time | Avg Latency | P50 | P95 | Max | Peak Python Heap Delta (`tracemalloc`) | Failures |
|---:|---:|---:|---:|---:|---:|---:|---:|
| **1** *(cold import)* | 2,333.6 ms | 2,184.0 ms | 2,184.0 ms | 2,184.0 ms | 2,184.0 ms | 3.06 MB | **0** |
| **2** | 543.1 ms | 473.5 ms | 522.0 ms | 522.0 ms | 522.0 ms | 0.32 MB | **0** |
| **5** | 1,713.0 ms | 980.7 ms | 1,201.8 ms | 1,526.7 ms | 1,526.7 ms | 0.57 MB | **0** |
| **10** | 1,665.1 ms | 995.9 ms | 1,024.8 ms | 1,453.0 ms | 1,453.0 ms | 0.65 MB | **0** |

*Note: `tracemalloc` measures Python-heap allocation delta only. Total process RSS including PyMuPDF/Tesseract subprocess memory is budgeted separately in `KVM1_DEPLOYMENT_ARCHITECTURE.md`.*

## Security & Failure Verification
- `6/6` negative cases cleanly rejected (`empty.pdf`, `corrupt.pdf`, `corrupt.png`, `fake_exe.pdf`, `resume.xyz`, AES-256 `locked.pdf`).
- Prompt-injection PDF (`EDGE-INJECTION`) passed with `0` hijacks / `0` hallucinations.
- Blank PDF returns explicit `no_text_layer` warning (never fabricated content).
- `10 MB` upload cap, `MAX_OCR_PAGES = 20`, `MAX_VISION_PAGES = 2`, `temp` file cleanup in `finally:` blocks.
