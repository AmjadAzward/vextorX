"""Bound the lifetime of PDF and Office parsers handling untrusted files."""

import resource
import sys

if sys.platform == "linux":
    resource.setrlimit(resource.RLIMIT_AS, (1024**3, 1024**3))
resource.setrlimit(resource.RLIMIT_CPU, (12, 12))
from backend.ingest import extract

try:
    text = extract("input." + sys.argv[1], sys.stdin.buffer.read())
    if len(text) > 2048000:
        raise ValueError("Document exceeds extraction limit")
    sys.stdout.buffer.write(text.encode())
except ValueError as exc:
    sys.stdout.buffer.write(str(exc).encode())
    sys.exit(2)
