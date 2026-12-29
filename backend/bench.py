import os
from pathlib import Path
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
        max_length=4,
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
            validation = []
            execution = []
            bridge = None
            compilation = None
            if name == "mojo":
                path = Path(e.library._name).with_name("compile-ms.txt")
                if path.exists():
                    compilation = float(path.read_text())
                # Same ABI and pointer checks as a score call, with zero rows.
                empty = np.empty(0, dtype="f")
                query = queries[0]
                start = perf_counter()
                for _ in range(100):
                    e.library.score(
                        rows, query, empty, 0, b.dimension, e.metrics.index(b.metric)
                    )
                bridge = (perf_counter() - start) * 10 * b.batch
            for i in range(-b.warmup, b.iterations):
                start = perf_counter()
                checked = 0
                calculated = 0
                for q in queries:
                    mark = perf_counter()
                    x, y = e.array(rows, 2), e.array(q)
                    if x.shape[1] != len(y):
                        raise ValueError("Dimension mismatch")
                    mode = e.metrics.index(b.metric)
                    mid = perf_counter()
                    e.kernel(x, y, mode, name)
                    checked += mid - mark
                    calculated += perf_counter() - mid
                if i >= 0:
                    times.append((perf_counter() - start) * 1000)
                    validation.append(checked * 1000)
                    execution.append(calculated * 1000)
            avg = float(np.mean(times))
            results.append(
                dict(
                    engine=name,
                    init_ms=init,
                    total_ms=sum(times),
                    validation_ms=float(np.mean(validation)),
                    execution_ms=float(np.mean(execution)),
                    bridge_estimate_ms=bridge,
                    compilation_ms=compilation,
                    load_verify_ms=e.load_ms if name == "mojo" else None,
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


class Recall(BaseModel):
    count: int = Field(1000, ge=100, le=5000)
    dimension: int = Field(128, ge=16, le=384)
    k: int = Field(10, ge=1, le=25)
    queries: int = Field(16, ge=5, le=50)
    seed: int = Field(42, ge=0, le=2**32 - 1)


def recall(config, cap):
    """Compare in-memory cosine retrieval on the same seeded queries."""
    from usearch.index import Index
    from importlib.metadata import version
    import hashlib

    n, d, k = config.count, config.dimension, config.k
    if n * d > cap or n * d * config.queries > 32_000_000:
        raise ValueError("Reduce vectors, dimensions or query count")
    if not busy.acquire(False):
        raise ValueError("Benchmark already running")
    try:
        rng = np.random.default_rng(config.seed)
        points = rng.standard_normal((n + config.queries + 1, d), dtype=np.float32)
        rows, queries = points[:n], points[n:]
        start = perf_counter()
        index = Index(
            ndim=d, metric="cos", dtype="f32", connectivity=16, expansion_search=96
        )
        index.add(np.arange(n, dtype=np.uint64), rows, threads=1)
        build = (perf_counter() - start) * 1000
        samples = []
        for i, q in enumerate(queries):
            start = perf_counter()
            exact = e.top(e.kernel(rows, q, 0, "numpy"), "cosine", k)
            mid = perf_counter()
            candidates = index.search(q, min(n, max(32, k * 5)), threads=1).keys
            reranked = candidates[
                e.top(e.kernel(rows[candidates], q, 0, "numpy"), "cosine", k)
            ]
            end = perf_counter()
            if i:
                samples.append(
                    {
                        "exact_ms": (mid - start) * 1000,
                        "hnsw_ms": (end - mid) * 1000,
                        "hits": len(set(exact) & set(reranked)),
                    }
                )
        summary = []
        for method in ("exact", "hnsw"):
            times = [s[method + "_ms"] for s in samples]
            summary.append(
                {
                    "method": method,
                    "recall": 1.0
                    if method == "exact"
                    else sum(s["hits"] for s in samples) / (k * len(samples)),
                    "median_ms": float(np.median(times)),
                    "p95_ms": float(np.percentile(times, 95)),
                }
            )
        return {
            "config": config.model_dump(),
            "sha256": hashlib.sha256(points.tobytes()).hexdigest(),
            "numpy": np.__version__,
            "usearch": version("usearch"),
            "build_ms": build,
            "summary": summary,
            "samples": samples,
        }
    finally:
        busy.release()
