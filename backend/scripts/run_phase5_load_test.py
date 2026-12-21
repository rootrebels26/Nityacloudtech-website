"""Phase 5 concurrency & memory load test for Hostinger KVM 1 (4 GB RAM target).

Measures 1, 2, 5, and 10 concurrent extraction attempts with cache cleared,
recording avg/P50/P95/max latency, peak Python RAM (tracemalloc), and failure rate.
"""
from __future__ import annotations

import asyncio
import json
import statistics
import sys
import time
import tracemalloc
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.services.ai.cache_service import ai_cache
import app.services.resume.unified_extractor as ue
from app.services.resume_studio.ai_service import ai_service

ue._enrich_profile_with_llm = lambda profile, raw_text: (profile, False)


async def _no_ai(*_a, **_kw):
    return None


ai_service.parse_section = _no_ai

SAMPLE_DIR = ROOT / "tests" / "fixtures" / "real_world_resumes" / "pdf_native"
SAMPLES = sorted(SAMPLE_DIR.glob("*.pdf"))[:5]


async def _run_one(path: Path, idx: int) -> tuple[float, str]:
    data = path.read_bytes()
    sem = ue._get_extraction_semaphore()
    t0 = time.perf_counter()
    async with sem:
        res = await ue.extract_unified_resume_async(f"load_{idx}_{path.name}", data)
    dt = (time.perf_counter() - t0) * 1000.0
    return dt, str(res.get("extraction_status") or "unknown")


async def _run_level(n: int) -> dict:
    ai_cache.clear()
    tracemalloc.start()
    t_wall0 = time.perf_counter()
    tasks = [_run_one(SAMPLES[i % len(SAMPLES)], i) for i in range(n)]
    outcomes = await asyncio.gather(*tasks, return_exceptions=True)
    wall_ms = (time.perf_counter() - t_wall0) * 1000.0
    _, peak_bytes = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    lats = []
    fails = 0
    for o in outcomes:
        if isinstance(o, Exception):
            fails += 1
        else:
            lats.append(o[0])
            if o[1] not in ("complete", "partial"):
                fails += 1
    lats.sort()
    p50 = lats[len(lats) // 2] if lats else 0.0
    p95 = lats[min(len(lats) - 1, int(len(lats) * 0.95))] if lats else 0.0
    return {
        "concurrency": n,
        "semaphore_limit": ue._max_concurrent_extractions(),
        "wall_ms": round(wall_ms, 1),
        "avg_ms": round(statistics.mean(lats), 1) if lats else 0.0,
        "p50_ms": round(p50, 1),
        "p95_ms": round(p95, 1),
        "max_ms": round(max(lats), 1) if lats else 0.0,
        "peak_py_ram_mb": round(peak_bytes / (1024 * 1024), 2),
        "failures": fails,
    }


async def main() -> None:
    results = []
    for level in (1, 2, 5, 10):
        results.append(await _run_level(level))
    print(json.dumps(results, indent=2))
    out = ROOT / "tests" / "fixtures" / "real_world_resumes" / "phase5_load_results.json"
    out.write_text(json.dumps(results, indent=2), encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())
