"""Bounded HNSW candidate generation followed by exact metric reranking."""

from threading import Lock
import hashlib
import os
import numpy as np
from usearch.index import Index

_lock = Lock()
_cached = None


def candidates(store, collection, metric, query, k):
    global _cached
    if metric not in ("cosine", "euclidean", "dot"):
        raise ValueError("HNSW supports cosine, dot and Euclidean search")
    if collection["count"] == 0:
        return []
    if (
        collection["count"] > 50000
        or collection["dimension"] * collection["count"] > 4000000
    ):
        raise ValueError("Collection exceeds HNSW memory limit. Use exact search.")
    key = (
        store.conn.engine.url.database,
        collection["id"],
        collection["updated"],
        metric,
    )
    with _lock:
        if not _cached or _cached[0] != key:
            idx = Index(
                ndim=collection["dimension"],
                metric={"cosine": "cos", "euclidean": "l2sq", "dot": "ip"}[metric],
                dtype="f32",
                connectivity=16,
                expansion_search=96,
            )
            snapshot = store.run(
                "select digest,graph from graph_cache where collection_id=:id and version=:v and metric=:m",
                id=collection["id"],
                v=collection["updated"],
                m=metric,
            ).first()
            restored = False
            if (
                snapshot
                and hashlib.sha256(snapshot.graph).hexdigest() == snapshot.digest
            ):
                try:
                    idx.load(snapshot.graph)
                    restored = len(idx) == collection["count"]
                except (ValueError, RuntimeError):
                    pass
            if not restored:
                for page in store.run(
                    "select id,data from vectors where collection_id=:id order by id",
                    id=collection["id"],
                ).partitions(256):
                    data = np.stack(
                        [np.frombuffer(row.data, dtype="<f4") for row in page]
                    )
                    idx.add(
                        np.array([row.id for row in page], dtype=np.uint64),
                        data,
                        threads=1,
                    )
                graph = idx.save()
                used = (
                    store.run("pragma page_count").scalar()
                    - store.run("pragma freelist_count").scalar()
                ) * store.run("pragma page_size").scalar()
                if not os.getenv("WORKSPACE_DIR") or used + len(graph) < 11_000_000:
                    store.run(
                        "insert or replace into graph_cache values(1,:id,:v,:m,:digest,:graph)",
                        id=collection["id"],
                        v=collection["updated"],
                        m=metric,
                        digest=hashlib.sha256(graph).hexdigest(),
                        graph=graph,
                    )
            _cached = (key, idx)
        idx = _cached[1]
        return (
            [
                int(x)
                for x in idx.search(
                    query, min(len(idx), max(32, k * 5)), threads=1
                ).keys
            ]
            if len(idx)
            else []
        )
