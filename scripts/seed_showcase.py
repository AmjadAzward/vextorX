"""Seed a dedicated empty hosted workspace. Repeated runs skip identical files."""

import hashlib
import json
import os
from pathlib import Path

import httpx

notes = json.loads(
    (
        Path(__file__).resolve().parents[1] / "datasets/showcase/field-notes.json"
    ).read_text()
)
name = "Luma Island · Field notes"
with httpx.Client(
    base_url=os.environ["API_URL"].rstrip("/") + "/api/v1/",
    headers={"X-API-Key": os.environ["VECTORX_SHOWCASE_KEY"]},
    timeout=120,
) as api:
    existing = api.get("collections").raise_for_status().json()
    if not existing:
        existing = [
            api.post(
                "collections",
                json={
                    "name": name,
                    "description": "Fictional island research logs for the public VectorX showcase.",
                    "metadata": {"dataset": "luma-v1"},
                },
            )
            .raise_for_status()
            .json()
        ]
    if (
        len(existing) != 1
        or existing[0]["id"] != 1
        or existing[0]["metadata"].get("dataset") != "luma-v1"
    ):
        raise SystemExit("Use an empty, dedicated showcase workspace")
    docs = api.get("documents?collection_id=1").raise_for_status().json()
    known = {d["name"]: d["id"] for d in docs}
    for title, content in notes.items():
        filename = title + ".txt"
        data = content.encode()
        if filename in known:
            doc = api.get(f"documents/{known[filename]}").raise_for_status().json()
            if doc["digest"] != hashlib.sha256(data).hexdigest():
                raise SystemExit(f"Existing document differs: {filename}")
            continue
        api.post(
            "documents/upload?collection_id=1&size=600&overlap=0",
            files={"file": (filename, data)},
        ).raise_for_status()
        print("Indexed", filename, flush=True)
    print("Stored vectors", api.get("collections/1").raise_for_status().json()["count"])
