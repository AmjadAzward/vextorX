import re
import asyncio
import hashlib
import hmac
import json
import logging
import os
import platform
import time
import uuid
from collections import deque
from contextlib import asynccontextmanager
from typing import Annotated, Literal

import numpy as np
from fastapi import APIRouter, FastAPI, HTTPException, Query, Request, UploadFile
from fastapi import Security
from fastapi.exceptions import RequestValidationError
from fastapi.security import APIKeyHeader
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError
from sqlalchemy.exc import IntegrityError

from dotenv import load_dotenv

load_dotenv(".env")
from . import bench, ingest, approximate
from . import engine as e
from .storage import migrate, now, store, current, workspace_root, select_workspace


@asynccontextmanager
async def lifespan(app):
    migrate()
    # Keep enough read slots for dashboard fan-out while bounding memory-heavy work.
    app.state.read_slots = asyncio.Semaphore(10)
    app.state.write_slots = asyncio.Semaphore(2)
    yield


app = FastAPI(title="VectorX", lifespan=lifespan)
api = APIRouter(
    prefix="/api/v1",
    dependencies=[Security(APIKeyHeader(name="X-API-Key", auto_error=False))],
)
requests = deque()
key = os.getenv("API_KEY", "")
max_bytes = 5 * 1024 * 1024


@app.middleware("http")
async def protect(req: Request, call_next):
    rid = uuid.uuid4().hex
    start = time.monotonic()
    token = req.headers.get("x-api-key", "")
    hosted = (
        workspace_root
        and req.url.path.startswith("/api/v1/")
        and req.url.path != "/api/v1/health"
    )
    writing = req.method in ("POST", "PATCH", "DELETE")
    if hosted and not re.fullmatch("[a-f0-9]{64}", token):
        response = JSONResponse(
            {"detail": "Use a private 64-character hex workspace key in X-API-Key"}, 401
        )
    elif key and not hmac.compare_digest(
        req.headers.get("x-api-key", "").encode(), key.encode()
    ):
        response = JSONResponse({"detail": "Invalid API key"}, 401)
    elif req.method in ("POST", "PATCH") and (
        not req.headers.get("content-length", "").isdigit()
        or int(req.headers["content-length"]) > max_bytes + 65536
    ):
        response = JSONResponse(
            {"detail": "Provide Content-Length up to 5 MiB plus framing"}, 413
        )
    else:
        while requests and requests[0][0] < start - 60:
            requests.popleft()
        identity = hashlib.sha256(token.encode()).digest() if hosted else None
        reached_limit = len(requests) >= int(os.getenv("RATE", "90"))
        if hosted and writing:
            reached_limit |= sum(entry[1] == identity for entry in requests) >= int(
                os.getenv("WORKSPACE_RATE", "45")
            )
        if writing and reached_limit:
            response = JSONResponse(
                {"detail": "Write limit reached"}, 429, headers={"Retry-After": "60"}
            )
        else:
            if writing:
                requests.append((start, identity))
            marker = None
            slot = None
            try:
                if hosted:
                    pool = (
                        req.app.state.write_slots
                        if writing
                        else req.app.state.read_slots
                    )
                    await asyncio.wait_for(pool.acquire(), timeout=15)
                    slot = pool
                    target = await asyncio.to_thread(
                        select_workspace, token, req.method in ("POST", "PATCH")
                    )
                    marker = current.set(target)
                async with asyncio.timeout(300):
                    response = await call_next(req)
            except TimeoutError:
                if hosted and slot is None:
                    response = JSONResponse(
                        {"detail": "Busy. Retry shortly."},
                        429,
                        headers={"Retry-After": "2"},
                    )
                else:
                    response = JSONResponse({"detail": "Request timed out"}, 504)
            except ValueError as exc:
                response = JSONResponse({"detail": str(exc)}, 422)
            finally:
                if marker is not None:
                    current.reset(marker)
                if slot is not None:
                    slot.release()
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Cache-Control"] = "private, no-store"
    response.headers["X-Request-ID"] = rid
    logging.getLogger("uvicorn.error").info(
        json.dumps(
            dict(
                id=rid,
                status=response.status_code,
                ms=round((time.monotonic() - start) * 1000, 2),
            )
        )
    )
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("ORIGINS", "http://localhost:3000").split(","),
    allow_methods=["GET", "POST", "DELETE", "PATCH"],
    allow_headers=["Content-Type", "X-API-Key"],
)


@app.exception_handler(RequestValidationError)
@app.exception_handler(ValidationError)
async def rejected_input(req, exc):
    # Keep invalid payloads and document text out of the response.
    details = [
        {"loc": err["loc"], "msg": err["msg"], "type": err["type"]}
        for err in exc.errors()[:10]
    ]
    return JSONResponse({"detail": details}, 422)


@app.exception_handler(ValueError)
async def invalid(req, exc):
    return JSONResponse({"detail": str(exc)}, 422)


@app.exception_handler(RuntimeError)
async def unavailable(req, exc):
    return JSONResponse(
        {"detail": "Processing unavailable. Check model and runtime configuration."},
        503,
    )


@app.exception_handler(IntegrityError)
async def conflict(req, exc):
    return JSONResponse(
        {"detail": "Duplicate name or document, or missing parent"}, 409
    )


Text = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=16000)
]
Vector = Annotated[list[float], Field(min_length=1, max_length=4096)]
Limit = Annotated[int, Query(ge=1, le=500)]
Offset = Annotated[int, Query(ge=0)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class Settings(Input):
    engine: e.Engine = "auto"
    metric: e.Metric = "cosine"
    model: str = ingest.models[0]
    k: int = Field(5, ge=1, le=100)
    size: int = Field(600, ge=32, le=4000)
    overlap: int = Field(80, ge=0, le=3999)
    benchmark_limit: int = Field(bench.limit, ge=1, le=bench.limit)


@api.get("/health")
def health():
    with store() as s:
        s.run("select 1")
    return {"status": "ok"}


@api.get("/settings")
def settings():
    with store() as s:
        raw = s.run("select data from settings").scalar()
        return Settings.model_validate_json(raw) if raw else Settings()


@api.patch("/settings")
def update(body: dict):
    cfg = Settings.model_validate(settings().model_dump() | body)
    e.select(cfg.engine)
    if cfg.model not in ingest.models or cfg.overlap >= cfg.size:
        raise ValueError("Invalid model or overlap")
    with store() as s:
        s.run(
            "insert or replace into settings values(1,:data)",
            data=cfg.model_dump_json(),
        )
        s.log("Settings saved")
    return cfg


@api.get("/engines")
def engines():
    return dict(
        active=(
            "unavailable"
            if (settings().engine == "mojo" and not e.library)
            or (settings().engine == "mps" and not e.gpu)
            else e.select(settings().engine)
        ),
        available=["numpy", "python"]
        + (["mojo"] if e.library else [])
        + (["mps"] if e.gpu else []),
        mojo=e.reason or "verified",
    )


@api.get("/system")
def system():
    return dict(
        os=platform.system(),
        cpu=platform.machine(),
        python=platform.python_version(),
        models=ingest.models,
        inference="ONNX Runtime (int8)"
        if os.getenv("MINILM_ONNX")
        else "Sentence Transformers",
        loaded=list(ingest.loaded),
        max_elements=bench.limit,
        **engines(),
    )


@api.get("/stats")
def stats():
    with store() as s:
        return s.one(
            """select (select count(*) from collections) collections,(select count(*) from documents) documents,(select count(*) from vectors) vectors,count(*) searches,avg(ms) latency,coalesce(sum(datetime(created)>=datetime('now','-60 seconds')),0) rpm from searches"""
        ) | dict(recent=s.all("select * from searches order by id desc limit 100"))


@api.get("/activity")
def activity(limit: Limit = 100, offset: Offset = 0):
    with store() as s:
        return s.all(
            "select * from activity order by id desc limit :l offset :o",
            l=limit,
            o=offset,
        )


class Edit(Input):
    name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
    ]
    description: str = ""
    metadata: dict = {}


class Create(Edit):
    dimension: int | None = Field(None, ge=1, le=4096)
    model: str | None = None
    metric: e.Metric | None = None


collection_sql = "select c.*,(select count(*) from vectors where collection_id=c.id) as count from collections c"


def decode(row):
    row["metadata"] = json.loads(row["metadata"])
    return row


@api.get("/collections")
def collections(limit: Limit = 100, offset: Offset = 0):
    with store() as s:
        return list(
            map(
                decode,
                s.all(
                    collection_sql + " order by id desc limit :l offset :o",
                    l=limit,
                    o=offset,
                ),
            )
        )


@api.get("/collections/{id}")
def collection(id: int):
    with store() as s:
        return decode(s.one(collection_sql + " where id=:id", id=id))


@api.post("/collections", status_code=201)
def create(body: Create):
    cfg = settings()
    model = body.model or cfg.model
    dim = body.dimension
    if model != "manual":
        actual = ingest.embed(["dimension"], model).shape[1]
        if dim and actual != dim:
            raise ValueError("Model dimension mismatch")
        dim = actual
    if not dim:
        raise ValueError("Provide manual vector dimension")
    with store() as s:
        cid = s.run(
            "insert into collections(name,description,metadata,model,dimension,metric,created,updated) values(:n,:d,:m,:model,:dim,:metric,:t,:t)",
            n=body.name,
            d=body.description,
            m=json.dumps(body.metadata),
            model=model,
            dim=dim,
            metric=body.metric or cfg.metric,
            t=now(),
        ).lastrowid
        s.log("Collection created", cid)
    return collection(cid)


@api.patch("/collections/{id}")
def edit(id: int, body: dict):
    current = collection(id)
    b = Edit.model_validate({k: current[k] for k in Edit.model_fields} | body)
    with store() as s:
        s.run(
            "update collections set name=:n,description=:d,metadata=:m where id=:id",
            n=b.name,
            d=b.description,
            m=json.dumps(b.metadata),
            id=id,
        )
        s.log("Collection edited", id)
    return collection(id)


@api.delete("/collections/{id}")
def remove(id: int):
    collection(id)
    with store() as s:
        s.run("delete from collections where id=:id", id=id)
        s.log("Collection deleted")
    return {"deleted": id}


@api.delete("/collections/{id}/vectors")
def clear(id: int):
    collection(id)
    with store() as s:
        for table in ("documents", "vectors"):
            s.run(f"delete from {table} where collection_id=:id", id=id)
        s.log("Collection cleared", id)
    return {"cleared": id}


class Item(Input):
    vector: Vector
    metadata: dict = {}
    model: str


def insert(s, c, v, meta, chunk=None):
    x = e.array(v)
    if len(x) != c["dimension"]:
        raise ValueError("Dimension mismatch")
    s.run(
        "insert into vectors(collection_id,chunk_id,data,metadata,created) values(:id,:chunk,:data,:meta,:t)",
        id=c["id"],
        chunk=chunk,
        data=x.astype("<f4").tobytes(),
        meta=json.dumps(meta),
        t=now(),
    )


@api.post("/collections/{id}/vectors", status_code=201)
def add(id: int, body: Annotated[list[Item], Field(min_length=1, max_length=2000)]):
    c = collection(id)
    with store() as s:
        for item in body:
            if item.model != c["model"]:
                raise ValueError("Model mismatch")
            insert(s, c, item.vector, item.metadata)
        s.log("Vectors imported", id)
    return {"inserted": len(body)}


join = """select v.id,v.data,v.metadata,d.name source,d.id document_id,h.position,h.content from vectors v left join chunks h on v.chunk_id=h.id left join documents d on h.document_id=d.id where v.collection_id=:id order by v.id"""


@api.get("/collections/{id}/vectors")
def vectors(id: int, limit: Limit = 100, offset: Offset = 0):
    c = collection(id)
    with store() as s:
        rows = s.all(join + " limit :l offset :o", id=id, l=limit, o=offset)
        for row in rows:
            decode(row).update(
                vector=np.frombuffer(row.pop("data"), "<f4").tolist(), model=c["model"]
            )
        return rows


@api.delete("/collections/{id}/vectors/{vector_id}")
def delete_vector(id: int, vector_id: int):
    with store() as s:
        row = s.one(
            "select chunk_id from vectors where id=:v and collection_id=:id",
            id=id,
            v=vector_id,
        )
        s.run("delete from vectors where id=:v", v=vector_id)
        s.run("delete from chunks where id=:h", h=row["chunk_id"])
        s.log("Vector deleted", id)
    return {"deleted": vector_id}


class Single(Input):
    text: Text
    model: str | None = None


class Batch(Input):
    texts: list[Text] = Field(min_length=1, max_length=128)
    model: str | None = None


@api.post("/embeddings")
def single(body: Single):
    return batch(Batch(texts=[body.text], model=body.model))[0]


@api.post("/embeddings/batch")
def batch(body: Batch):
    return ingest.embed(body.texts, body.model or settings().model).tolist()


@api.post("/documents/upload", status_code=201)
def upload(
    collection_id: int,
    file: UploadFile,
    size: Annotated[int, Query(ge=32, le=4000)] | None = None,
    overlap: Annotated[int, Query(ge=0)] | None = None,
):
    c = collection(collection_id)
    cfg = settings()
    name = file.filename or ""
    if "/" in name or "\\" in name or not name.isprintable() or len(name) > 240:
        raise ValueError("Invalid filename")
    raw = file.file.read(max_bytes + 1)
    if len(raw) > max_bytes:
        raise HTTPException(413, "5 MiB maximum")
    digest = hashlib.sha256(raw).hexdigest()
    with store() as s:
        if s.run(
            "select id from documents where collection_id=:id and digest=:d",
            id=collection_id,
            d=digest,
        ).scalar():
            raise HTTPException(409, "Duplicate document")
    parts = ingest.chunks(
        ingest.parse(name, raw),
        size or cfg.size,
        cfg.overlap if overlap is None else overlap,
    )
    embeddings = ingest.embed(parts, c["model"])
    with store() as s:
        doc = s.run(
            "insert into documents(collection_id,name,digest,bytes,created) values(:id,:n,:d,:b,:t)",
            id=collection_id,
            n=name,
            d=digest,
            b=len(raw),
            t=now(),
        ).lastrowid
        for i, (part, v) in enumerate(zip(parts, embeddings, strict=True)):
            chunk = s.run(
                "insert into chunks(document_id,position,content) values(:doc,:p,:c)",
                doc=doc,
                p=i,
                c=part,
            ).lastrowid
            insert(s, c, v, {"source": name, "chunk": i}, chunk)
        s.log("Document indexed", collection_id)
    return document(doc)


@api.get("/documents")
def documents(collection_id: int | None = None, limit: Limit = 100, offset: Offset = 0):
    with store() as s:
        return s.all(
            "select id,collection_id,name,created,bytes,(select count(*) from chunks where document_id=documents.id) chunks from documents where :id is null or collection_id=:id order by id desc limit :l offset :o",
            id=collection_id,
            l=limit,
            o=offset,
        )


@api.get("/documents/{id}")
def document(id: int):
    with store() as s:
        return s.one("select * from documents where id=:id", id=id) | dict(
            chunks=s.all(
                "select position,content from chunks where document_id=:id order by position",
                id=id,
            )
        )


@api.delete("/documents/{id}")
def delete_document(id: int):
    with store() as s:
        cid = s.one("select collection_id from documents where id=:id", id=id)[
            "collection_id"
        ]
        s.run("delete from documents where id=:id", id=id)
        s.log("Document deleted", cid)
    return {"deleted": id}


class Search(Input):
    algorithm: Literal["exact", "hnsw", "hybrid"] = "exact"
    collection_id: int
    vector: Vector | None = None
    query: Text | None = None
    metric: e.Metric | None = None
    engine: e.Engine | None = None
    k: int | None = Field(None, ge=1, le=100)
    threshold: float | None = None
    filters: dict = {}


def resolve(b, c):
    if (b.vector is None) == (b.query is None):
        raise ValueError("Supply either query or vector")
    q = e.array(b.vector) if b.vector else ingest.embed([b.query], c["model"])[0]
    if len(q) != c["dimension"]:
        raise ValueError("Dimension mismatch")
    return q


def fuse(s, body, best, k, depth):
    # Only literal tokens enter MATCH. Use the same eligible set as dense search.
    tokens = list(dict.fromkeys(re.findall(r"[^\W_]+", body.query.lower())))[:32]
    expr = " OR ".join('"' + t + '"' for t in tokens)
    ranked = {
        r["id"]: r | dict(dense_rank=i, fusion=1 / (60 + i))
        for i, r in enumerate(best, 1)
    }
    if expr:
        sql = """select v.id,v.metadata,d.name source,d.id document_id,h.position,h.content,
        bm25(passages) relevance from passages join chunks h on h.id=passages.rowid
        join vectors v on v.chunk_id=h.id join documents d on d.id=h.document_id
        where passages match :expr and v.collection_id=:cid order by relevance,v.id"""
        rank = 0
        for row in s.run(sql, expr=expr, cid=body.collection_id).mappings():
            r = decode(dict(row))
            if not all(
                key in r["metadata"] and r["metadata"][key] == value
                for key, value in body.filters.items()
            ):
                continue
            rank += 1
            match = ranked.setdefault(r["id"], r | dict(fusion=0, score=None))
            match.update(
                lexical_rank=rank,
                bm25=-r["relevance"],
                fusion=match["fusion"] + 1 / (60 + rank),
            )
            if rank >= depth:
                break
    result = sorted(ranked.values(), key=lambda r: (-r["fusion"], r["id"]))[:k]
    for r in result:
        r["dense_score"] = r["score"]
        r["score"] = r.pop("fusion")
    return result


@api.post("/search")
def search(body: Search):
    start = time.perf_counter()
    cfg = settings()
    c = collection(body.collection_id)
    engine = e.select(body.engine or cfg.engine)
    metric = body.metric or c["metric"]
    k = body.k or cfg.k
    hybrid = body.algorithm == "hybrid"
    if hybrid and (not body.query or body.threshold is not None):
        raise ValueError("Hybrid requires a text query and no distance threshold")
    depth = max(50, k * 5) if hybrid else k
    q = resolve(body, c)
    best = []
    with store() as s:
        stmt = join
        params = {"id": c["id"]}
        if body.algorithm == "hnsw":
            ids = approximate.candidates(s, c, metric, q, k)
            params.update({f"v{i}": v for i, v in enumerate(ids)})
            bind = ",".join(f":v{i}" for i in range(len(ids))) or "NULL"
            stmt = join.replace("order by v.id", f"and v.id in ({bind}) order by v.id")
        for page in s.run(stmt, **params).mappings().partitions(512):
            rows = [decode(dict(r)) for r in page]
            rows = [
                r
                for r in rows
                if all(
                    key in r["metadata"] and r["metadata"][key] == value
                    for key, value in body.filters.items()
                )
            ]
            if not rows:
                continue
            values = e.scores(
                [np.frombuffer(r.pop("data"), "<f4") for r in rows], q, metric, engine
            )
            best.extend(
                rows[i] | dict(score=float(values[i]))
                for i in e.top(values, metric, depth, body.threshold)
            )
            best = sorted(
                best, key=lambda r: r["score"], reverse=metric in e.metrics[:2]
            )[:depth]
        if hybrid:
            best = fuse(s, body, best, k, depth)
    ms = (time.perf_counter() - start) * 1000
    with store() as s:
        s.run(
            "insert into searches(collection_id,engine,metric,ms,hits,created) values(:id,:e,:m,:ms,:hits,:t)",
            id=c["id"],
            e=engine,
            m=metric,
            ms=ms,
            hits=len(best),
            t=now(),
        )
        s.log("Search executed")
    return dict(
        results=best,
        engine=engine,
        metric="rrf" if hybrid else metric,
        ms=ms,
        algorithm=body.algorithm,
    )


@api.post("/search/batch")
def searches(body: Annotated[list[Search], Field(min_length=1, max_length=32)]):
    return [search(b) for b in body]


class Projection(Search):
    offset: int = Field(0, ge=0)
    limit: int = Field(500, ge=1, le=1000)
    dimensions: Literal[2, 3] = 2
    features: bool = False


@api.post("/projection")
def project(body: Projection):
    c = collection(body.collection_id)
    rows = vectors(c["id"], body.limit, body.offset)
    if not rows:
        return []
    data = [r.pop("vector") for r in rows]
    nearest = set()
    if body.query or body.vector:
        q = resolve(body, c)
        nearest = set(
            e.top(
                e.scores(data, q, c["metric"], settings().engine),
                c["metric"],
                body.k or 5,
            )
        )
        data.append(q)
        rows.append(dict(id="query", metadata={}))
    x = np.array(data, dtype=np.float32)
    x -= x.mean(axis=0)
    # Randomized PCA keeps the working matrix narrow even for thousands of dimensions.
    rank = min(32 if body.features else body.dimensions, *x.shape)
    if min(x.shape) > rank + 8:
        sketch = x @ np.random.default_rng(7).standard_normal(
            (x.shape[1], rank + 8), dtype="f"
        )
        for _ in range(3):
            basis = np.linalg.qr(sketch, mode="reduced")[0]
            sketch = x @ (x.T @ basis)
        reduced = basis.T @ x
    else:
        reduced = x
    coords = x @ np.linalg.svd(reduced, full_matrices=False)[2][:rank].T
    return [
        r
        | dict(
            x=float(p[0]),
            y=float(p[1]) if len(p) > 1 else 0,
            z=float(p[2]) if len(p) > 2 else 0,
            neighbor=i in nearest,
        )
        | ({"features": p.tolist()} if body.features else {})
        for i, (r, p) in enumerate(zip(rows, coords))
    ]


@api.post("/benchmarks/recall")
def compare_recall(body: bench.Recall):
    return bench.recall(body, settings().benchmark_limit)


@api.post("/benchmarks", status_code=201)
def run(body: bench.Bench):
    if body.count * body.dimension > settings().benchmark_limit:
        raise ValueError("Exceeds configured benchmark limit")
    results = bench.measure(body)
    with store() as s:
        rid = s.run(
            "insert into benchmarks(config,created) values(:cfg,:t)",
            cfg=body.model_dump_json(),
            t=now(),
        ).lastrowid
        for result in results:
            s.run(
                "insert into results values(:id,:e,:d)",
                id=rid,
                e=result["engine"],
                d=json.dumps(result),
            )
        s.log("Benchmark recorded")
    return benchmark(rid)


@api.get("/benchmarks")
def benchmarks(limit: Limit = 50, offset: Offset = 0):
    with store() as s:
        ids = s.all(
            "select id from benchmarks order by id desc limit :l offset :o",
            l=limit,
            o=offset,
        )
    return [benchmark(row["id"]) for row in ids]


@api.get("/benchmarks/{id}")
def benchmark(id: int):
    with store() as s:
        row = s.one("select * from benchmarks where id=:id", id=id)
        row["config"] = json.loads(row["config"])
        row["results"] = [
            json.loads(r["data"])
            for r in s.all(
                "select data from results where run=:id order by rowid", id=id
            )
        ]
        return row


@api.delete("/benchmarks/{id}")
def delete_benchmark(id: int):
    benchmark(id)
    with store() as s:
        s.run("delete from benchmarks where id=:id", id=id)
        s.log("Benchmark removed")
    return {"deleted": id}


class Operation(Input):
    operation: Literal["normalize", "add", "subtract", "multiply"]
    vector: Vector
    operand: Vector | float | None = None
    engine: e.Engine = "auto"


@api.post("/vectors/compute")
def compute(body: Operation):
    if body.operation == "normalize":
        engine = e.select(body.engine)
        result = e.normalize(body.vector, engine)
    else:
        engine = "numpy" if body.engine == "auto" else body.engine
        if body.operand is None or (body.operation == "multiply") != isinstance(
            body.operand, float
        ):
            raise ValueError(
                "Multiply requires a scalar. Addition and subtraction require a vector."
            )
        result = e.arithmetic(body.vector, body.operand, body.operation, engine)
    return {"engine": engine, "vector": result.tolist()}


app.include_router(api)
