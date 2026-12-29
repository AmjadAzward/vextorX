"""Run from the repository root with python -m sdk.check."""

import os
import socket
import subprocess
import sys
import tempfile
import time
from contextlib import ExitStack
from pathlib import Path
import httpx
from .vectorx import Client, Shards


def start(stack, path):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    origin = f"http://127.0.0.1:{port}"
    process = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "backend.main:app",
            "--port",
            str(port),
            "--log-level",
            "warning",
        ],
        env=dict(os.environ, DB_PATH=str(path), WORKSPACE_DIR="", API_KEY=""),
    )
    stack.callback(process.wait)
    stack.callback(process.terminate)
    for _ in range(100):
        if process.poll() is not None:
            raise RuntimeError("API failed to start")
        try:
            httpx.get(origin + "/api/v1/health").raise_for_status()
            return Client(origin)
        except httpx.ConnectError:
            time.sleep(0.15)
    raise TimeoutError(origin)


def main():
    with tempfile.TemporaryDirectory() as tmp, ExitStack() as stack:
        nodes = []
        for i in range(2):
            client = start(stack, Path(tmp) / f"{i}.db")
            cid = client.create("Test", model="manual", dimension=2)["id"]
            nodes.append((client, cid))
        shards = Shards(*nodes)
        keys = [
            next(str(i) for i in range(100) if shards.route(str(i)) == node)
            for node in nodes
        ]
        for i, key in enumerate(keys):
            shards.add(key, [dict(model="manual", vector=[1 - i, i])])
        assert shards.search(vector=[0, 1], k=1)[0]["shard"] == 1
        subprocess.run(
            [
                "node",
                "sdk/check.mjs",
                *[c.origin.split("/api/v1/")[0] for c, _ in nodes],
                *keys,
            ],
            check=True,
        )
        print("Both clients passed against two independent databases.")


if __name__ == "__main__":
    main()
