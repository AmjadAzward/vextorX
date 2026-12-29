"""Exercise all Info.md routes inside a disposable hosted workspace."""

import argparse
from pathlib import Path
import re
import secrets
import httpx


def verify(c):
    spec = set(
        re.findall(
            r"^(GET|POST|DELETE|PATCH) +(/api/v1/\S+)",
            Path("Info.md").read_text(),
            re.M,
        )
    )
    seen = set()

    def call(method, path, **kwargs):
        res = c.request(method, path, **kwargs)
        res.raise_for_status()
        route = "/api/v1/" + path.split("?")[0]
        seen.add(
            (
                method,
                re.sub(
                    r"/vectors/\d+",
                    "/vectors/{vector_id}",
                    re.sub(
                        r"(collections|benchmarks|documents)/\d+", r"\1/{id}", route
                    ),
                ),
            )
        )
        return res.json()

    for p in (
        "health",
        "system",
        "engines",
        "stats",
        "activity",
        "settings",
        "collections",
        "benchmarks",
        "documents",
    ):
        call("GET", p)
    call("PATCH", "settings", json={"k": 4})
    a = call("POST", "collections", json={"name": "Acceptance"})
    p = "collections/" + str(a["id"])
    call("GET", p)
    call("PATCH", p, json={"description": "Smoke"})
    vector = call("POST", "embeddings", json={"text": "a question about mountains"})
    assert (
        len(call("POST", "embeddings/batch", json={"texts": ["mountain", "river"]}))
        == 2
    )
    call("POST", p + "/vectors", json=[{"vector": vector, "model": a["model"]}])
    items = call("GET", p + "/vectors")
    call("DELETE", p + "/vectors/" + str(items[0]["id"]))
    doc = call(
        "POST",
        "documents/upload?collection_id=" + str(a["id"]),
        files={"file": ("note.txt", b"Rivers carry water to the ocean.")},
    )
    q = {"collection_id": a["id"], "query": "water"}
    assert len(call("POST", "search", json=q)["results"]) == 1
    assert len(call("POST", "search/batch", json=[q, q])) == 2
    for m in ("GET", "DELETE"):
        call(m, "documents/" + str(doc["id"]))
    b = call("POST", "benchmarks", json={"count": 100, "dimension": 17})
    for m in ("GET", "DELETE"):
        call(m, "benchmarks/" + str(b["id"]))
    call("DELETE", p)
    print("Verified", len(seen & spec), "of", len(spec), "required endpoints")
    assert not spec - seen


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "origin", help="HTTPS origin of a test deployment with WORKSPACE_DIR enabled"
    )
    origin = parser.parse_args().origin.rstrip("/")
    if not origin.startswith("https://"):
        parser.error("Use HTTPS")
    with httpx.Client(
        base_url=origin + "/api/v1/",
        headers={"X-API-Key": secrets.token_hex(32)},
        timeout=60,
    ) as client:
        verify(client)
