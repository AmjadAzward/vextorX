# VectorX clients

Run examples from the repository root after `make setup` and start the API. Python uses HTTPX. JavaScript uses fetch, FormData and Web Crypto. Both default to localhost. For hosted use, pass the HTTPS API origin and workspace key to the constructor. Keep keys out of shared source files and logs.

## Upload and search

```python
from sdk.vectorx import Client

api = Client()
notes = api.create("Field notes")
api.upload(notes["id"], "walk.txt", b"On route ZX17 we spotted a kingfisher.")
hits = api.search(notes["id"], query="ZX17 bird", algorithm="hybrid", k=3)
print(hits["results"])
```

```js
import { Client } from "./sdk/vectorx.mjs"

const api = new Client()
const notes = await api.create("Travel notes")
await api.upload(notes.id, "train.txt", new Blob(["Train T48 departs at noon."]))
console.log(await api.search(notes.id, { query: "T48 departure", algorithm: "hybrid" }))
```

## Signed object storage

Generate short-lived, single-object HTTPS links with your provider. For example, use a presigned S3 GET link for a PDF and a PUT link for JSON. If signing the upload content type, specify `application/json`. Choose a new destination because PUT can replace an object.

```python
import os

api.import_object(notes["id"], "field.pdf", os.environ["SIGNED_GET_URL"])
report = api.search(notes["id"], query="kingfisher", algorithm="hybrid")
api.export_results(os.environ["SIGNED_PUT_URL"], report)
```

The client reads up to 5 MiB, then uploads the bytes to VectorX. Cloud requests run without VectorX headers. Reports contain matching text and metadata. Each call transfers one object. Use trusted links only.

## Sharding across servers

Provision one collection per server with the same model, dimensions, normalization and inference configuration. Keep node order stable. These examples assume two local servers with collection 1 on each.

```python
from sdk.vectorx import Client, Shards

pool = Shards((Client("http://localhost:8000"), 1),
              (Client("http://localhost:8001"), 1))
pool.upload("bird.txt", b"A kingfisher has a long bill.")
print(pool.search(query="bird anatomy", k=3))
```

```js
import { Client, Shards } from "./sdk/vectorx.mjs"

const pool = new Shards([new Client("http://localhost:8000"), 1],
                        [new Client("http://localhost:8001"), 1])
console.log(await pool.search({ query: "bird anatomy", k: 3 }))
```

Both clients route uploads by filename and vector batches by an explicit key passed to `add(key, records)`. They use the first four SHA-256 bytes of the UTF-8 key as a big-endian integer modulo the node count. Search requests the local top K from every node concurrently and sorts by the common metric. Results include the zero-based shard number. A failed node fails the query. There is no automatic replication, failover, rebalancing or cross-node transaction. The public demo runs a single API service.

Run `.venv/bin/python -m sdk.check` with Node.js 24 to test both clients against two disposable API processes.
