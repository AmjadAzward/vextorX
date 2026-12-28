from pathlib import Path
import os
import httpx
from dotenv import load_dotenv

load_dotenv(".env")
with httpx.Client(
    base_url=os.getenv("API_URL", "http://localhost:8000") + "/api/v1/",
    headers={"X-API-Key": os.getenv("API_KEY", "")},
    timeout=300,
) as client:
    r = client.post(
        "collections", json={"name": "Engineering notes"}
    ).raise_for_status()
    for path in sorted(Path("datasets/sample").glob("*.md")):
        print(
            client.post(
                "documents/upload",
                params={"collection_id": r.json()["id"]},
                files={"file": (path.name, path.read_bytes())},
            )
            .raise_for_status()
            .status_code
        )
