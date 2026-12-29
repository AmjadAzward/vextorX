"""VectorX Python client. Requires httpx and Python 3.10 or newer."""

import hashlib
from concurrent.futures import ThreadPoolExecutor
import httpx


class Client:
    def __init__(self, origin="http://localhost:8000", key=""):
        self.origin = origin.rstrip("/") + "/api/v1/"
        self.headers = {"X-API-Key": key}

    def request(self, method, path, **kwargs):
        return (
            httpx.request(
                method, self.origin + path, headers=self.headers, timeout=300, **kwargs
            )
            .raise_for_status()
            .json()
        )

    def create(self, name, **options):
        return self.request("POST", "collections", json=dict(name=name, **options))

    def upload(self, cid, name, data):
        return self.request(
            "POST",
            f"documents/upload?collection_id={int(cid)}",
            files={"file": (name, data)},
        )

    def add(self, cid, records):
        return self.request("POST", f"collections/{int(cid)}/vectors", json=records)

    def search(self, cid, **options):
        return self.request("POST", "search", json=dict(collection_id=cid, **options))

    def import_object(self, cid, name, signed_url):
        """Read a user-supplied HTTPS object with a signed GET URL."""
        if httpx.URL(signed_url).scheme != "https":
            raise ValueError("HTTPS required")
        data = bytearray()
        with httpx.stream("GET", signed_url, timeout=60) as response:
            if not response.is_success:
                raise ValueError(f"Cloud read failed ({response.status_code})")
            for part in response.iter_bytes(65536):
                data.extend(part)
                if len(data) > 5 * 1024**2:
                    raise ValueError("Object exceeds 5 MiB")
        return self.upload(cid, name, bytes(data))

    @staticmethod
    def export_results(signed_url, results):
        """Write a JSON report using a signed PUT URL. Never send API headers."""
        if httpx.URL(signed_url).scheme != "https":
            raise ValueError("HTTPS required")
        response = httpx.put(signed_url, json=results, timeout=60)
        if not response.is_success:
            raise ValueError(f"Cloud write failed ({response.status_code})")


class Shards:
    """Ordered (Client, collection_id) pairs with one embedding space."""

    def __init__(self, *nodes):
        if not nodes:
            raise ValueError("Supply at least one node")
        self.nodes = nodes

    def route(self, key):
        digest = hashlib.sha256(key.encode()).digest()
        return self.nodes[int.from_bytes(digest[:4], "big") % len(self.nodes)]

    def upload(self, name, data):
        client, cid = self.route(name)
        return client.upload(cid, name, data)

    def add(self, key, records):
        client, cid = self.route(key)
        return client.add(cid, records)

    def search(self, k=5, metric="cosine", **query):
        if query.get("algorithm", "exact") != "exact":
            raise ValueError("Use exact search for comparable shard scores")

        def fetch(node):
            client, cid = node
            return client.search(cid, k=k, metric=metric, **query)["results"]

        with ThreadPoolExecutor(max_workers=min(8, len(self.nodes))) as pool:
            hits = [
                dict(row, shard=i)
                for i, rows in enumerate(pool.map(fetch, self.nodes))
                for row in rows
            ]
        return sorted(
            hits, key=lambda row: row["score"], reverse=metric in ("cosine", "dot")
        )[:k]
