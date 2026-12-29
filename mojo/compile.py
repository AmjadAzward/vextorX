"""Compile once and record wall time alongside the shared library."""

from pathlib import Path
import subprocess
import sys
import time

root = Path(__file__).parent
start = time.perf_counter()
subprocess.run(
    [
        "mojo",
        "build",
        *sys.argv[1:],
        "--emit",
        "shared-lib",
        str(root / "kernel.mojo"),
        "-o",
        str(root / "kernel.so"),
    ],
    check=True,
)
(root / "compile-ms.txt").write_text(str((time.perf_counter() - start) * 1000))
