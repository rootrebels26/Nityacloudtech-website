"""Cross-platform (Linux RSS / resource.getrusage + fallback) extraction memory benchmark.

Run on the Hostinger KVM 1 Ubuntu VPS before production cutover:
    ./venv/bin/python scripts/measure_linux_rss.py
"""
from __future__ import annotations

import asyncio
import json
import os
import platform
import statistics
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.services.ai.cache_service import ai_cache
import app.services.resume.unified_extractor as ue


def _get_rss_mb() -> float:
    # Prefer /proc/self/status on Linux for exact current RSS
    proc_status = Path("/proc/self/status")
    if proc_status.exists():
        for line in proc_status.read_text(encoding="utf-8", errors="ignore").splitlines():
            if line.startswith("VmRSS:"):
                kb = float(line.split()[1])
                return round(kb / 1024.0, 2)
    try:
        import resource
        ru = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        # Linux reports KB, macOS reports bytes
        return round(ru / 1024.0 if sys.platform.startswith("linux") else ru / (1024.0 * 1024.0), 2)
    except ImportError:
        return -1.0


def _get_peak_rss_mb() -> float:
    try:
        import resource
        ru = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
        return round(ru / 1024.0 if sys.platform.startswith("linux") else ru / (1024.0 * 1024.0), 2)
    except ImportError:
        return -1.0


async def _run_level(samples: list[Path], n: int) -> dict:
    ai_cache.clear()
    sem = ue._get_extraction_semaphore()
    rss_before = _get_rss_mb()
    t0 = time.perf_counter()

    async def _one(p: Path, idx: int) -> tuple[float, bool]:
        t1 = time.perf_counter()
        async with sem:
            res = await ue.extract_unified_resume_async(f"rss_{idx}_{p.name}", p.read_bytes())
        return (time.perf_counter() - t1) * 1000.0, res.get("extraction_status") in ("complete", "partial")

    out = await asyncio.gather(*[_one(samples[i % len(samples)], i) for i in range(n)], return_exceptions=True)
    wall_ms = (time.perf_counter() - t0) * 1000.0
    rss_after = _get_rss_mb()
    lats = sorted(x[0] for x in out if isinstance(x, tuple))
    fails = sum(1 for x in out if not isinstance(x, tuple) or not x[1])
    return {
        "concurrency": n,
        "semaphore_limit": ue._max_concurrent_extractions(),
        "wall_ms": round(wall_ms, 1),
        "avg_ms": round(statistics.mean(lats), 1) if lats else 0.0,
        "p95_ms": round(lats[min(len(lats) - 1, int(len(lats) * 0.95))], 1) if lats else 0.0,
        "rss_before_mb": rss_before,
        "rss_after_mb": rss_after,
        "peak_rss_mb": _get_peak_rss_mb(),
        "failures": fails,
    }


async def main() -> None:
    fixtures = ROOT / "tests" / "fixtures" / "real_world_resumes"
    samples = [
        *sorted((fixtures / "pdf_native").glob("*.pdf"))[:2],
        *sorted((fixtures / "pdf_scanned").glob("*.pdf"))[:1],
    ]
    if not samples:
        raise SystemExit("No PDF fixtures found.")
    report = {
        "platform": platform.platform(),
        "python": sys.version.split()[0],
        "max_concurrent_extractions": os.getenv("MAX_CONCURRENT_EXTRACTIONS", "2"),
        "levels": [await _run_level(samples, lvl) for lvl in (1, 2, 5, 10)],
    }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
