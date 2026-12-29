"""Small functional concurrency and isolation check against a local test instance."""

import concurrent.futures
import statistics
import time
import httpx


def run():
    with httpx.Client(base_url="http://127.0.0.1:8000/api/v1/", timeout=90) as api:
        row = (
            api.post(
                "collections",
                json={"name": "Concurrent queries", "dimension": 3, "model": "manual"},
            )
            .raise_for_status()
            .json()
        )
        path = "collections/" + str(row["id"])
        try:
            api.post(
                path + "/vectors",
                json=[{"model": "manual", "vector": [i, 1, 0]} for i in range(1, 501)],
            ).raise_for_status()

            def query(i):
                response = api.post(
                    "search",
                    json={
                        "collection_id": row["id"],
                        "vector": [i, 1, 0],
                        "k": 1,
                        "metric": "euclidean",
                    },
                )
                data = response.raise_for_status().json()
                assert data["results"][0]["score"] == 0
                return response.elapsed.total_seconds() * 1000

            start = time.monotonic()
            with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
                latencies = list(executor.map(query, range(1, 41)))
            print(
                f"{len(latencies)} searches in {time.monotonic() - start:.2f}s, median {statistics.median(latencies):.2f}ms, p95 {sorted(latencies)[37]:.2f}ms"
            )
        finally:
            api.delete(path).raise_for_status()


if __name__ == "__main__":
    run()
