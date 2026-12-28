import os
from threading import Lock
from time import perf_counter

import numpy as np
import psutil
from pydantic import BaseModel, Field

from . import engine as e

limit = int(os.getenv("MAX_ELEMENTS", "8000000"))
busy = Lock()


class Bench(BaseModel):
    count: int = Field(1000, ge=1, le=1000000)
    dimension: int = Field(384, ge=1, le=4096)
    metric: e.Metric = "cosine"
    iterations: int = Field(5, ge=1, le=100)
    batch: int = Field(1, ge=1, le=32)
    seed: int = Field(42, ge=0)
    warmup: int = Field(1, ge=0, le=10)
    engines: list[e.Engine] = Field(
        default_factory=lambda: ["numpy", "python"] + (["mojo"] if e.library else []),
        min_length=1,
        max_length=3,
    )


def measure(b):
    names = list(dict.fromkeys(map(e.select, b.engines)))
    size = b.count * b.dimension
    if (
        size > limit
        or b.count * max(8, b.dimension) * b.batch * (b.iterations + b.warmup)
        > limit * 6
    ):
        raise ValueError("Benchmark exceeds memory or work limit")
    if not busy.acquire(False):
        raise ValueError("Benchmark already running")
    try:
        start = perf_counter()
        rng = np.random.default_rng(b.seed)
        rows = rng.standard_normal((b.count, b.dimension), dtype="f")
        queries = rng.standard_normal((b.batch, b.dimension), dtype="f")
        init = (perf_counter() - start) * 1000
        results = []
        for name in names:
            times = []
            for i in range(-b.warmup, b.iterations):
                start = perf_counter()
                for q in queries:
                    e.scores(rows, q, b.metric, name)
                if i >= 0:
                    times.append((perf_counter() - start) * 1000)
            avg = float(np.mean(times))
            results.append(
                dict(
                    engine=name,
                    init_ms=init,
                    total_ms=sum(times),
                    mean_ms=avg,
                    median_ms=float(np.median(times)),
                    p95_ms=float(np.percentile(times, 95)),
                    p99_ms=float(np.percentile(times, 99)),
                    queries_s=1000 * b.batch / avg,
                    vectors_s=1000 * b.batch * b.count / avg,
                    rss_mb=psutil.Process().memory_info().rss / 1e6,
                    speedup=(results[0]["mean_ms"] / avg if results else 1),
                )
            )
        return results
    finally:
        busy.release()


if __name__ == "__main__":
    print(measure(Bench()))
