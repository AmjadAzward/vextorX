import io, os, tempfile
import numpy as np
import pytest
from fastapi.testclient import TestClient
from docx import Document
from pypdf import PdfWriter

tmp = tempfile.TemporaryDirectory()
os.environ.update(DB_PATH=tmp.name + "/test.db", API_KEY="test", RATE="1000")
from backend import main, engine as e, ingest, bench


@pytest.fixture
def api():
    with TestClient(
        main.app, headers={"X-API-Key": "test"}, base_url="http://testserver/api/v1/"
    ) as client:
        yield client


@pytest.mark.parametrize("d", [1, 3, 4, 7, 32, 385])
@pytest.mark.parametrize("engine", ["python", "numpy", "mojo", "mps"])
def test_numeric(d, engine):
    if engine == "mps" and not e.gpu:
        pytest.skip("MPS unavailable")
    if engine == "mojo" and not e.library:
        pytest.skip("Mojo unavailable")
    x = np.random.default_rng(8).normal(size=(17, d))
    x[0] = 0
    for m in e.metrics:
        for q in x[:2]:
            np.testing.assert_allclose(
                e.scores(x, q, m, engine),
                e.scores(x, q, m, "python"),
                rtol=2e-5,
                atol=2e-5,
            )
    np.testing.assert_allclose(
        e.normalize(x[1], engine), e.normalize(x[1], "python"), atol=1e-5
    )
    assert not e.normalize(x[0], engine).any()


def test_limits(monkeypatch):
    monkeypatch.setattr(e, "library", None)
    assert e.select("auto") == "numpy"
    with pytest.raises(ValueError):
        e.select("mojo")
    for bad in ([], [np.inf], [np.nan], [1, 2]):
        with pytest.raises(ValueError):
            e.scores([[1]], bad, "dot")
    for engine in ["numpy", "python"]:
        assert e.arithmetic([1], [2], "add", engine) == 3
        assert e.arithmetic([1], [2], "subtract", engine) == -1
        assert e.arithmetic([1], 2, "multiply", engine) == 2
    with pytest.raises(ValueError):
        bench.measure(bench.Bench(count=1000000))
    with pytest.raises(ValueError):
        ingest.chunks("hello", 4, 4)


def test_api(api):
    assert TestClient(main.app).get("/api/v1/health").status_code == 401
    assert api.get("health").headers["x-request-id"]
    assert api.get("engines").json()["active"] == e.select("auto")
    data = dict(name="test", dimension=2, model="manual")
    cid = api.post("collections", json=data).json()["id"]
    path = f"collections/{cid}"
    assert api.post("collections", json=data).status_code == 409
    assert (
        api.patch(path, json={"description": "edited"}).json()["description"]
        == "edited"
    )
    query = dict(collection_id=cid, vector=[1, 0])
    assert api.post("search", json=query).json()["results"] == []
    item = dict(model="manual", vector=[1, 0], metadata={"group": 1})
    for invalid in [dict(vector=[1]), dict(model="other")]:
        assert (
            api.post(path + "/vectors", json=[item, item | invalid]).status_code == 422
        )
    assert api.get(path).json()["count"] == 0
    assert (
        api.post(
            path + "/vectors", json=[item, dict(model="manual", vector=[0, 1])]
        ).status_code
        == 201
    )
    main.migrate()
    assert api.get(path).json()["count"] == 2
    results = api.post(
        "search/batch",
        json=[
            query,
            query | dict(filters={"group": 1}),
            query | dict(metric="euclidean", threshold=0.1),
        ],
    ).json()
    assert [len(r["results"]) for r in results] == [2, 1, 1]
    assert results[0]["results"][0]["metadata"] == {"group": 1}
    assert len(api.post("projection", json=query).json()) == 3
    assert api.delete(path + "/vectors").is_success
    assert api.delete(path).is_success
    assert api.get(path).status_code == 404


def test_benchmark(api):
    result = api.post("benchmarks", json={"count": 30, "dimension": 17}).json()
    assert result["results"][0]["speedup"] == 1
    for row in result["results"]:
        assert row["vectors_s"] == pytest.approx(30000 / row["mean_ms"])
        assert row["p99_ms"] >= row["median_ms"] > 0
    assert api.get("benchmarks").json()[0] == result
    assert api.delete("benchmarks/" + str(result["id"])).is_success


def test_files():
    for name, data in [
        ("a.exe", b"xxx"),
        ("a.txt", b"\0"),
        ("a.json", b"{"),
        ("a.pdf", b"%PDF"),
    ]:
        with pytest.raises(ValueError):
            ingest.extract(name, data)
    doc = Document()
    doc.add_paragraph("test")
    buf = io.BytesIO()
    doc.save(buf)
    assert ingest.parse("file.docx", buf.getvalue()) == "test"
    pdf = PdfWriter()
    pdf.add_blank_page(100, 100)
    buf = io.BytesIO()
    pdf.write(buf)
    with pytest.raises(ValueError, match="OCR"):
        ingest.parse("blank.pdf", buf.getvalue())
    assert ingest.extract("a.csv", b"x,y") == "x | y"
    assert ingest.extract("a.json", b"[]") == "[]"


def test_semantic(api):
    vectors = api.post("embeddings/batch", json={"texts": ["hello", "world"]}).json()
    assert len(vectors) == 2 and len(vectors[0]) == 384
    assert np.linalg.norm(vectors[0]) == pytest.approx(1, abs=1e-5)
    cid = api.post("collections", json={"name": "semantic"}).json()["id"]
    path = f"documents/upload?collection_id={cid}"
    for name in ("../bad.txt", "file.exe"):
        assert api.post(path, files={"file": (name, b"hello")}).status_code == 422
    files = {"file": ("animal.md", b"Domestic cats purr.")}
    doc = api.post(path, files=files).json()
    assert api.post(path, files=files).status_code == 409
    assert api.post(
        path, files={"file": ("code.txt", b"JavaScript is a programming language.")}
    ).is_success
    hits = api.post("search", json=dict(collection_id=cid, query="kitten")).json()[
        "results"
    ]
    assert hits[0]["source"] == "animal.md"
    assert api.delete(f"documents/{doc['id']}").is_success
    assert api.get(f"collections/{cid}").json()["count"] == 1
    api.delete(f"collections/{cid}")
    assert not api.get("documents").json()


def test_compute(api):
    assert api.post(
        "vectors/compute",
        json={"operation": "multiply", "vector": [1, 2], "operand": 3},
    ).json()["vector"] == [3, 6]
    assert api.post(
        "vectors/compute", json={"operation": "normalize", "vector": [0, 0]}
    ).json()["vector"] == [0, 0]
    assert (
        api.post(
            "vectors/compute",
            json={"operation": "subtract", "vector": [1, 2], "operand": 3},
        ).status_code
        == 422
    )


def test_workspace_isolation(monkeypatch, tmp_path):
    import secrets
    from backend import storage

    monkeypatch.setattr(main, "workspace_root", str(tmp_path))
    monkeypatch.setattr(storage, "workspace_root", str(tmp_path))
    monkeypatch.setattr(main, "key", "")
    first, second = ({"X-API-Key": secrets.token_hex(32)} for _ in range(2))
    with TestClient(main.app, base_url="http://testserver/api/v1/") as client:
        assert client.get("health").status_code == 200
        assert client.get("collections").status_code == 401
        assert (
            client.get("collections", headers={"X-API-Key": "../invalid"}).status_code
            == 401
        )
        data = dict(name="workspace test", model="manual", dimension=2)
        assert client.post("collections", headers=first, json=data).status_code == 201
        assert client.get("collections", headers=second).json() == []
        assert client.delete("collections/1", headers=second).status_code == 404
        assert client.post("collections", headers=second, json=data).status_code == 201
        assert client.delete("collections/1", headers=second).status_code == 200
        storage.workspace_db.cache_clear()
        assert client.get("collections/1", headers=first).json()["name"] == data["name"]


@pytest.mark.parametrize("metric", ["cosine", "dot", "euclidean"])
def test_hnsw_and_projection(api, metric):
    c = api.post(
        "collections",
        json={"name": "HNSW " + metric, "model": "manual", "dimension": 17},
    ).json()
    path = f"collections/{c['id']}"
    rows = np.random.default_rng(42).normal(size=(605, 17))
    rows /= np.linalg.norm(rows, axis=1, keepdims=True)
    api.post(
        path + "/vectors", json=[dict(vector=v.tolist(), model="manual") for v in rows]
    ).raise_for_status()
    body = dict(collection_id=c["id"], vector=rows[570].tolist(), metric=metric, k=10)
    exact = api.post("search", json=body).json()["results"]
    hits = (
        api.post("search", json=body | {"algorithm": "hnsw"})
        .raise_for_status()
        .json()["results"]
    )
    assert len({v["id"] for v in exact} & {v["id"] for v in hits}) >= 8
    assert hits[0]["id"] == exact[0]["id"]
    page = (
        api.post(
            "projection", json=body | dict(offset=500, dimensions=3, features=True)
        )
        .raise_for_status()
        .json()
    )
    assert len(page) == 106 and any(p["z"] != 0 for p in page)
    assert page[-1]["id"] == "query" and page[70]["neighbor"]
    api.delete(path + "/vectors/" + str(exact[0]["id"])).raise_for_status()
    after = (
        api.post("search", json=body | {"algorithm": "hnsw"})
        .raise_for_status()
        .json()["results"]
    )
    assert after[0]["id"] != exact[0]["id"]
    api.delete(path).raise_for_status()


def test_timing():
    report = bench.measure(bench.Bench(count=128, dimension=31, batch=2))
    for row in report:
        assert row["mean_ms"] >= row["execution_ms"] > 0
        assert row["validation_ms"] > 0
        if row["engine"] == "mojo":
            assert row["bridge_estimate_ms"] > 0 and row["load_verify_ms"] > 0
        else:
            assert row["bridge_estimate_ms"] is None


def test_scan():
    import shutil

    if not shutil.which("tesseract"):
        pytest.skip("Install Tesseract with English data")
    from pathlib import Path

    data = Path(__file__).with_name("scan.pdf").read_bytes()
    assert "search" in ingest.parse("scan.pdf", data).lower()


def test_hosted_throttle_and_validation(monkeypatch, tmp_path):
    from backend import storage
    import secrets
    from collections import deque

    monkeypatch.setattr(main, "workspace_root", str(tmp_path))
    monkeypatch.setattr(storage, "workspace_root", str(tmp_path))
    monkeypatch.setattr(main, "key", "")
    monkeypatch.setattr(main, "requests", deque())
    monkeypatch.setenv("WORKSPACE_RATE", "1")
    with TestClient(main.app, base_url="http://testserver/api/v1/") as client:
        first = {"X-API-Key": secrets.token_hex(32)}
        second = {"X-API-Key": secrets.token_hex(32)}
        result = client.post(
            "search", json={"collection_id": "private data"}, headers=first
        )
        assert result.status_code == 422 and "private data" not in result.text
        assert result.headers["cache-control"] == "private, no-store"
        assert result.headers["x-content-type-options"] == "nosniff"
        assert client.post("search", headers=first, json={}).status_code == 429
        assert client.post("search", headers=second, json={}).status_code == 422
        assert client.get("collections", headers=first).status_code == 200
        assert (
            "access-control-allow-origin"
            not in client.get(
                "collections", headers=first | {"Origin": "https://untrusted.invalid"}
            ).headers
        )


def test_workspace_concurrent_sessions(monkeypatch, tmp_path):
    from concurrent.futures import ThreadPoolExecutor
    from backend import storage
    import secrets

    monkeypatch.setattr(main, "workspace_root", str(tmp_path))
    monkeypatch.setattr(storage, "workspace_root", str(tmp_path))
    monkeypatch.setattr(main, "key", "")
    with TestClient(main.app, base_url="http://testserver/api/v1/") as client:
        headers = [{"X-API-Key": secrets.token_hex(32)} for i in range(4)]

        def create(i):
            row = (
                client.post(
                    "collections",
                    headers=headers[i % 4],
                    json={"name": str(i), "model": "manual", "dimension": 5},
                )
                .raise_for_status()
                .json()
            )
            return row["name"]

        with ThreadPoolExecutor(max_workers=8) as pool:
            assert list(pool.map(create, range(12))) == list(map(str, range(12)))

            def inspect(i):
                rows = (
                    client.get("collections", headers=headers[i % 4])
                    .raise_for_status()
                    .json()
                )
                return {r["name"] for r in rows}

            for i, values in enumerate(pool.map(inspect, range(32))):
                assert values == {str(j) for j in range(i % 4, 12, 4)}
        assert not main.app.state.write_slots.locked()
        assert not main.app.state.read_slots.locked()


def test_brief_endpoints(api):
    from scripts.acceptance import verify

    verify(api)


def test_hybrid_and_snapshot(api, monkeypatch):
    from backend import approximate

    cid = api.post("collections", json={"name": "Flight notes"}).json()["id"]
    doc = (
        api.post(
            f"documents/upload?collection_id={cid}",
            files={
                "file": (
                    "travel.txt",
                    b"The ticket code is EX709. Paris is the capital of France.",
                )
            },
        )
        .raise_for_status()
        .json()
    )
    body = dict(collection_id=cid, query='EX709 " OR *', algorithm="hybrid")
    hit = api.post("search", json=body).raise_for_status().json()["results"][0]
    assert hit["lexical_rank"] == 1 and hit["dense_rank"] == 1
    assert hit["score"] == pytest.approx(2 / 61)
    assert not api.post("search", json=body | dict(filters={"source": "other"})).json()[
        "results"
    ]
    assert api.post("search", json=body | dict(threshold=0.1)).status_code == 422
    graph = body | dict(algorithm="hnsw")
    api.post("search", json=graph).raise_for_status()
    monkeypatch.setattr(approximate, "_cached", None)

    def no_build(*args, **kwargs):
        pytest.fail("Rebuilt an existing graph")

    monkeypatch.setattr(approximate.Index, "add", no_build)
    assert (
        api.post("search", json=graph).raise_for_status().json()["results"][0]["id"]
        == hit["id"]
    )
    api.delete(f"documents/{doc['id']}").raise_for_status()
    assert not api.post("search", json=body).json()["results"]
    with main.store() as s:
        assert not s.all("select * from graph_cache where collection_id=:id", id=cid)
        assert not s.all("select rowid from passages where passages match 'EX709'")
    api.delete(f"collections/{cid}").raise_for_status()


def test_recall_report(api):
    path = "benchmarks/recall"
    args = {"seed": 17, "count": 150, "dimension": 32, "queries": 6, "k": 5}
    result = api.post(path, json=args).raise_for_status().json()
    assert result["config"] == args
    assert len(result["samples"]) == 6
    assert result["sha256"] == api.post(path, json=args).json()["sha256"]
    assert result["sha256"] != api.post(path, json=args | {"seed": 18}).json()["sha256"]
    assert result["summary"][0]["recall"] == 1
    hits = sum(row["hits"] for row in result["samples"])
    assert result["summary"][1]["recall"] == hits / 30
    assert 0 < hits <= 30
    assert (
        api.post(
            path, json={"count": 5000, "dimension": 384, "queries": 50}
        ).status_code
        == 422
    )
