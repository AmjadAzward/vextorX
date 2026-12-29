import ctypes
import math
from pathlib import Path
from typing import Literal

import numpy as np
from . import accelerator
from time import perf_counter

gpu = accelerator.supported()

Metric = Literal["cosine", "dot", "euclidean", "manhattan"]
Engine = Literal["auto", "numpy", "python", "mojo", "mps"]
metrics = ("cosine", "dot", "euclidean", "manhattan")
library = None


def array(data, ndim=1):
    x = np.ascontiguousarray(data, dtype=np.float32)
    if (
        x.ndim != ndim
        or not x.size
        or not np.isfinite(x).all()
        or np.max(np.abs(x)) > 1e12
    ):
        raise ValueError("Expected nonempty finite vectors with magnitudes <= 1e12")
    return x


def select(name):
    if name == "mps" and gpu:
        return name
    if name == "auto":
        return "mojo" if library else "numpy"
    if name in ("numpy", "python") or name == "mojo" and library:
        return name
    raise ValueError(f"Engine {name} unavailable")


def normalize(vector, engine="auto"):
    x = array(vector).copy()
    name = select(engine)
    if name == "mojo":
        library.normalize(x, len(x))
    elif name == "mps":
        return accelerator.unit(x)
    elif name == "python":
        values = x.tolist()
        size = math.hypot(*values) or 1
        return np.array([a / size for a in values], dtype="f")
    else:
        x /= np.linalg.norm(x) or 1
    return x


def reference(a, b, metric):
    if metric == "euclidean":
        return math.dist(a, b)
    if metric == "manhattan":
        return sum(abs(x - y) for x, y in zip(a, b))
    dot = sum(x * y for x, y in zip(a, b))
    if metric == "dot":
        return dot
    return dot / (math.hypot(*a) * math.hypot(*b) or 1)


def scores(rows, query, metric, engine="auto"):
    x, q = array(rows, 2), array(query)
    if x.shape[1] != len(q):
        raise ValueError("Dimension mismatch")
    mode = metrics.index(metric)
    name = select(engine)
    return kernel(x, q, mode, name)


def kernel(x, q, mode, name):
    metric = metrics[mode]
    if name == "mps":
        return accelerator.compute(x, q, mode)
    if name == "mojo":
        result = np.empty(len(x), dtype="f")
        library.score(x, q, result, *x.shape, mode)
        return result
    if name == "python":
        b = q.tolist()
        return np.fromiter((reference(a.tolist(), b, metric) for a in x), float)
    if mode == 2:
        return np.linalg.norm(x - q, axis=1)
    if mode == 3:
        return np.abs(x - q).sum(axis=1)
    dot = x @ q
    if mode == 1:
        return dot
    norm = np.linalg.norm(x, axis=1) * np.linalg.norm(q)
    return np.divide(dot, norm, out=np.zeros_like(dot), where=norm != 0)


def top(values, metric, k, threshold=None):
    sign = 1 if metric in metrics[2:] else -1
    order = np.argsort(values * sign, kind="stable")
    if threshold is not None:
        order = order[values[order] * sign <= threshold * sign]
    return order[:k]


def arithmetic(a, b, operation, engine):
    a = array(a)
    b = float(b) if operation == "multiply" else array(b)
    if not np.isscalar(b) and a.shape != b.shape:
        raise ValueError("Dimension mismatch")
    op = {
        "add": lambda x, y: x + y,
        "subtract": lambda x, y: x - y,
        "multiply": lambda x, y: x * y,
    }[operation]
    if engine == "python":
        return array(
            [
                op(x, y)
                for x, y in zip(
                    a.tolist(), [b] * len(a) if np.isscalar(b) else b.tolist()
                )
            ]
        )
    if engine != "numpy":
        raise ValueError("Arithmetic supports numpy and python")
    return array(op(a, b))


def load():
    global library
    lib = ctypes.CDLL(str(Path(__file__).resolve().parents[1] / "mojo/kernel.so"))
    ptr = np.ctypeslib.ndpointer(dtype=np.float32, flags="C_CONTIGUOUS")
    lib.score.argtypes = [ptr] * 3 + [ctypes.c_ssize_t] * 3
    lib.normalize.argtypes = [ptr, ctypes.c_ssize_t]
    lib.normalize.restype = lib.score.restype = None
    library = lib
    rng = np.random.default_rng(3)
    for d in (3, 8, 385):
        x = rng.normal(size=(8, d))
        x[0] = 0
        for m in metrics:
            np.testing.assert_allclose(
                scores(x, x[2], m, "mojo"),
                scores(x, x[2], m, "numpy"),
                atol=2e-5,
                rtol=2e-5,
            )
        np.testing.assert_allclose(
            normalize(x[2], "mojo"), normalize(x[2], "numpy"), atol=1e-5
        )


load_start = perf_counter()
reason = None
try:
    load()
except (OSError, AttributeError, AssertionError) as exc:
    library = None
    reason = type(exc).__name__

load_ms = (perf_counter() - load_start) * 1000 if library else None
