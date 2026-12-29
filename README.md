# VectorX

**Search documents and photos, trace answers to passages, and measure the code that ranks them.**

VectorX is a self-hosted semantic search console by Amjad Azward. Load documents, inspect ranked passages and compare CPU implementations on the same data. Local mode targets one trusted workspace. The hosted console separates browser workspaces.

![Python 3.12](https://img.shields.io/badge/Python-3.12-3776ab) ![License MIT](https://img.shields.io/badge/license-MIT-7857cf)

![VectorX dashboard showing measured local activity](docs/dashboard.png)

## Live application

**[Open the live sample collection](https://vextorx.vercel.app/showcase)** to try hybrid search and the interactive graph without creating a workspace. The 12 fictional Luma Island reports are indexed in a dedicated Railway database. Ask “What happened to camera RC-07?” and expand **Why this result?** to see how the camera report ranked.

For a separate deployment, generate a fresh 64-character lowercase hexadecimal workspace key. Set it as the server-only secret `VECTORX_SHOWCASE_KEY` in the frontend deployment and your seeding shell. Set `API_URL` in the shell to the same trusted HTTPS origin as `NEXT_PUBLIC_API_URL`. Run `.venv/bin/python scripts/seed_showcase.py` once against an empty hosted workspace. Repeated runs skip identical documents. Reserve this workspace for public samples only. The showcase reads collection 1 and accepts text searches. It never needs a visitor’s workspace key.


[Studio](https://vextorx.vercel.app/studio) · [Console](https://vextorx.vercel.app/dashboard) · [Collections](https://vextorx.vercel.app/collections) · [API reference](https://api-production-2a3a559e.up.railway.app/docs) · [Browser-only demo](https://vextorx.vercel.app/demo)

The hosted console runs on Vercel. Railway runs FastAPI, quantized MiniLM via ONNX Runtime, Mojo, NumPy and Python. A persistent volume holds a separate SQLite database for each workspace. The service may take a moment to wake up.

Use non-sensitive sample files. A random key in browser local storage grants full access to your workspace. Copy it from Settings before clearing site data or switching devices. There's no password recovery. Use that key as X-API-Key with the hosted API. Anyone can start a new workspace. The browser-only demo processes text on-device and discards passages on reload.

## Try Studio

1. Create a MiniLM collection under [Collections](https://vextorx.vercel.app/collections). Upload a short report in [Documents](https://vextorx.vercel.app/documents).
2. Open [Studio](https://vextorx.vercel.app/studio) and ask “What date was the release scheduled for?” Expand the numbered passages to check the answer.
3. Choose **Image search**, create a gallery and add a few photos. Try “a narrow road between trees” even if the file is named IMG_0042.jpg.

![Studio answering a question from the sample Python notes](docs/studio.png)

| Feature | How it works | Where it runs |
| --- | --- | --- |
| Ask documents | Hybrid search retrieves three passages. FLAN-T5 Small reads the first 350 characters from each. A draft must appear in a source or the console shows a labeled excerpt. | API retrieval and browser generation |
| Image search | CLIP encodes images and descriptions in the same 512-dimensional space. Galleries save filenames, previews and embeddings. | Browser encoding and API ranking |
| Hybrid search | SQLite FTS5 BM25 and vector similarity contribute separate ranks. Inspect both in Search. | API |
| Passkey accounts | Open a separate workspace with a compatible passkey under Settings. | Hosted console |
| Multi-server search | Both SDKs distribute writes and merge exact results across API nodes. | Your client and servers |
| Cloud objects | Import a document with a signed GET link or export results with a signed PUT link. | Python client |

First use downloads roughly 90 MB for answers and 150 MB for both CLIP encoders. These optional models come from pinned Hugging Face revisions and run through WebAssembly. Browser caching and memory limits vary. Questions run independently. The last ten turns stay in the open Studio view. A matching quotation can still be irrelevant, so check the passage. Image uploads accept up to 12 JPEG, PNG or WebP files of up to 5 MiB each. Originals stay on your device.

### Choosing a search mode

| Mode | Use it for | Score |
| --- | --- | --- |
| Exact | Exhaustive vector ranking and distance thresholds | Selected metric |
| Hybrid | Text queries with names, codes or specialized vocabulary | Reciprocal rank fusion, higher is better |
| HNSW | Approximate candidates followed by exact reranking | Selected metric |

Hybrid mode takes up to 32 literal query terms and the top `max(50, 5 × k)` eligible candidates from each ranking. Each appearance contributes `1 / (60 + rank)`. Leave the distance threshold blank. SQL triggers keep the keyword index in sync. SQLite must have FTS5 enabled. Startup migrates existing databases and indexes existing chunks. Back up your database before upgrading.

### Investigate a result

- In [Search](https://vextorx.vercel.app/search), expand **Why this result?** to see how the metric or rank fusion determined the order. Highlighted words show literal overlap. They do not measure how much an individual word influenced an embedding.
- Choose **Preview PDF** under a Search or Studio passage. This tab remembers the last three PDFs uploaded from Documents until reload. Otherwise, select the original file. The browser checks its SHA-256 digest against the indexed document before opening it locally. PDF.js estimates the best page and highlights matching words on its text layer. Scans without a text layer keep highlights in the extracted passage. Use the page controls to check ambiguous matches.
- In [Visualizer](https://vextorx.vercel.app/visualizer), open **3D knowledge graph** and click **Map connections**. Drag to rotate, choose a node and adjust the minimum cosine. Each document uses a normalized sum of sampled chunk vectors. Imported vectors form individual nodes. The graph combines the three strongest neighbors per node, so a popular node can have more than three links. Edges indicate similarity only. For responsiveness, the view samples the first 300 vectors or 500,000 coordinates, whichever comes first, and displays at most 48 nodes.

![Document connections and similarity scores](docs/connections.png)

### Measuring retrieval quality

Open [Benchmarks](https://vextorx.vercel.app/benchmarks) and expand **Retrieval quality**. Change the seed or dataset size, select **Measure recall** and export the run. The API also accepts the following request against a default local instance.

```sh
curl http://localhost:8000/api/v1/benchmarks/recall -H 'Content-Type: application/json' -d '{"count":1000,"dimension":128,"queries":16,"k":10,"seed":42}'
```

NumPy exhaustive cosine search supplies the reference top K. USearch HNSW selects up to five times K candidates with a minimum of 32, bounded by collection size. NumPy reranks these candidates. Recall is the fraction of reference neighbors recovered across all queries. The JSON includes individual timings, median and p95, index build time, package versions and a digest of the generated float32 data, including one warm-up query. The same seed reproduces input data with the same generator and environment. Latency varies. This synthetic test measures approximate retrieval accuracy and excludes document ingestion, model inference, storage and networking.

### Hosted sign-in

Under **Settings → Passkey accounts**, create a new account with a discoverable passkey that supports WebAuthn PRF. The passkey derives a workspace key for this site. It opens a separate database and leaves your original data in place. Sign out to return to the original browser workspace. Passkey sessions use tab storage. A copied key still grants full access. Keep a secure backup. The account name is a label in your passkey manager. There is no email login or recovery service.

### Build with VectorX

See the [Python and JavaScript client guide](sdk/README.md) for uploads, signed cloud transfers and multi-server search. Run `.venv/bin/python -m sdk.check` to verify cross-language routing against two temporary servers.

## Quick start

Install uv, Node.js 24 or compatible, npm and Make. Run from the repository root.

```sh
make setup
make mojo     # optional on supported hardware
make dev
```

Open [the console](http://localhost:3000) and [Swagger](http://localhost:8000/docs). In a second terminal run `make seed` once against an empty workspace. Select **Engineering notes** in Search and try “How can I process a huge file in Python?” The four sample Markdown files are original content.

The first model-backed collection or embedding downloads the default Sentence Transformers all-MiniLM-L6-v2 model. This can take several minutes. It produces 384-dimensional normalized embeddings. After caching, start with `HF_HUB_OFFLINE=1 make dev` for offline use. Uncached models still require a download. Set MODELS to a comma-separated allowlist of trusted model IDs. Dimensions are detected at creation. Use a manual collection and explicit dimension to skip the model entirely.

## How it works

```mermaid
flowchart LR
  UI[Next.js console] --> API[FastAPI v1]
  API --> Embedding[Sentence Transformers]
  Embedding --> DB[(SQLite)]
  API --> DB
  DB --> Scan[Exact search in pages of 512]
  Scan --> CPU[Mojo / NumPy / Python]
  CPU --> Rank[Threshold and stable top K]
  Rank --> API
```

- **backend/** contains API routes, ingestion, engine selection, benchmarks, SQLite schema upgrades and tests. SQLAlchemy uses parameter binding and foreign key cascades. Float32 vectors use little-endian binary blobs. Migrations advance SQLite user_version on startup. Back up the database before upgrades.
- **frontend/** contains Next.js App Router pages, TypeScript components, Tailwind styles, a shadcn-style Radix button, Lucide icons, Recharts, Motion, TanStack Query and Playwright tests. Use Ctrl or Cmd + K for navigation.
- **mojo/** contains the CPU kernel and build script. **scripts/** and **datasets/sample/** contain the ingestion example. Synthetic benchmark inputs are generated from the recorded seed.
- **docs/** includes the screenshot and [dependency notices](docs/third-party.md). **Info.md** is the original project brief.

Tested locally with Python 3.12.16, FastAPI 0.170.1, SQLAlchemy 2.1.10, NumPy 2.6.0, Sentence Transformers 6.3.0, Torch 2.16.0, Mojo 1.3.0, Node 25.9.0, Next 16.5.3, React 19.3.1, TypeScript 5.9.3 and Tailwind 4.3.5. See [Python pins](backend/requirements.txt) and [npm lockfile](frontend/package-lock.json).

## Engines and ranking

Auto loads the shared library only after comparing fixed-seed scores and normalization with NumPy. Without a verified library, Auto uses NumPy. An explicit unavailable selection returns an error. Rebuild the kernel before restarting the API after toolchain changes. The C ABI passes contiguous Float32 memory through ctypes. Four-lane SIMD handles complete groups and a scalar loop handles tails. Floating-point reduction order can change near ties. Verification uses absolute and relative score tolerances of 0.00002.

Use the [Mojo requirements](https://mojolang.org/docs/requirements/) and [installation guide](https://mojolang.org/install/) for host compatibility. This build was verified on macOS 26.5.2 ARM64 with Apple clang 17. On Intel macOS use the reference engines or run the API and kernel on a supported Linux machine with a C linker. The default container uses NumPy. On compatible Macs, select MPS to score vectors and normalize them on the Apple GPU through PyTorch. The API checks numerical results before advertising MPS. Auto still selects the verified Mojo CPU library or NumPy. Railway is CPU-only.

Exact search is the default. Select HNSW for approximate cosine, dot or Euclidean retrieval. USearch builds an index on first use. Each workspace saves its latest graph in SQLite with a checksum, collection version and metric. Mutations invalidate the saved graph. The process holds one hot index. Hosted snapshots are skipped when the estimated database plus graph would reach 11 MB. Search reranks up to five times K candidates (minimum 32, bounded by collection size) and applies the requested filters. Use exact search for exhaustive filtering or Manhattan distance. HNSW accepts up to 50,000 vectors and four million elements.

Cosine and dot rank highest first. Their threshold is a minimum. Euclidean and Manhattan rank lowest first and use a maximum. A zero vector normalizes to zero and scores zero for cosine. Ties retain vector ID order. Metadata filters require exact equality for all supplied fields. Browse vectors in pages of 100. The visualizer pages through the entire collection, with 100 to 1,000 vectors per view plus an optional query. It computes PCA independently for each page, using a randomized subspace for wide matrices. t-SNE and UMAP run in a browser worker on up to 32 principal components. They require at least five points and may vary between runs. All projections can distort distances. Neighbor markings use the original dimensions for the visible page. In 3D, use yaw and pitch to rotate the view.

## API examples

The examples assume local unauthenticated access. Add an X-API-Key header if enabled. Replace 1 with the collection ID returned by the API.

```sh
base=http://localhost:8000/api/v1
curl "$base/engines"
curl "$base/collections" -H 'Content-Type: application/json' -d '{"name":"Notes"}'
curl "$base/documents/upload?collection_id=1" -F file=@datasets/sample/ai.md
curl "$base/search" -H 'Content-Type: application/json' \
  -d '{"collection_id":1,"query":"related meanings","engine":"auto","k":5,"filters":{"source":"ai.md"}}'
curl "$base/benchmarks" -H 'Content-Type: application/json' -d '{"count":1000,"dimension":384}'
```

Use TXT, Markdown, CSV, JSON, PDF or DOCX. Uploads are synchronous, one request per file. The console processes multiple files sequentially. Limits are 5 MiB, 100 PDF pages and 512 chunks per file. Size and overlap count characters. Long chunks may be truncated by the model. Upload progress measures transferred bytes. Indexing starts after transfer. The Docker and Railway images include English Tesseract OCR for up to eight image-only pages within the parser time limit. For local OCR install Tesseract with English language data on PATH. Split longer scans before upload. Duplicate bytes are rejected within a collection. Deleting a document removes its chunks and vectors.

The vector import endpoint accepts an array such as `[{"vector":[1,0],"model":"manual","metadata":{"group":"A"}}]` for a manual 2D collection. Keep each import below 2,000 rows and 5 MiB. Exports contain vectors, model and metadata. Back up SQLite for full document history. Supply vector instead of query for raw searches. Batch search accepts up to 32 search objects. List endpoints support limit and offset. See [OpenAPI](http://localhost:8000/openapi.json) for all routes.

## Measurements

One local Apple silicon run scored 1,000 random 384-dimensional vectors against one cosine query, seed 42, one warm-up and five timed batches. Mean batch latency was 0.224 ms for NumPy, 0.241 ms for Mojo and 19.845 ms for Python. This small sample describes that run only.

The lab reports full batch time, input initialization, validation and execution separately. Execution includes device transfers and the native call. The bridge estimate times 100 zero-row calls with the same Mojo ABI and scales the mean to the batch size. It overlaps execution. Compilation time is recorded by the build script, and startup verification is timed when the server loads the kernel. Neither enters batch latency. Model loading, storage and ranking are excluded. Speedup divides the first selected engine's mean by each engine's mean. RSS is a process snapshot in decimal MB. Percentiles need many samples to be useful. The dashboard measures end-to-end search work including lazy model initialization and reports requests in the last minute. Deleting a collection also deletes its search history.

## Commands and testing

| Make target | Manual equivalent |
| --- | --- |
| setup | `uv venv -p 3.12 && uv pip install -r backend/requirements.txt && npm ci --prefix frontend` |
| init | `.venv/bin/python -m backend.storage` |
| mojo | `uv pip install mojo==1.3.0 && sh mojo/build.sh` |
| dev | `.venv/bin/python -m uvicorn backend.main:app` and `npm --prefix frontend run dev -- -H localhost` in separate shells |
| test | `.venv/bin/python -m pytest -q && npm --prefix frontend test` |
| build | `.venv/bin/python -m compileall -q backend && npm --prefix frontend run build` |
| benchmark | `.venv/bin/python -m backend.bench` |
| seed | `.venv/bin/python scripts/seed.py` |
| smoke | `cd frontend && npx playwright test tests/smoke.spec.ts` |

Run `cd frontend && npx playwright install chromium` once. Start both services on the default ports and run smoke against a disposable database. It writes a collection, a document, search history and a real benchmark. Backend tests use a temporary database and the real default model. Mojo, MPS and OCR tests skip if the corresponding runtime is unavailable. Run `cd frontend && npx playwright test tests/explore.spec.ts` for HNSW, pagination, rotation and nonlinear projections. The standalone demo test expects DEMO_URL pointing at the deployed /demo route.

For a bounded local concurrency check, run `.venv/bin/python scripts/load_check.py` against a disposable local API. It checks 40 exact searches from four clients against 500 vectors. On one Apple silicon run it took 0.30 seconds, with a 27.01 ms median and 46.65 ms p95. The test excludes document ingestion and does not establish production capacity.

## Deployment and troubleshooting

Copy .env.example to .env for API and Compose overrides. For local Next.js set NEXT_PUBLIC_API_URL in the shell or frontend/.env.local before building. Never place keys in NEXT_PUBLIC variables. The browser can supply a key in Settings. Compose binds both ports to loopback and mounts a named volume for SQLite and the model cache.

```sh
docker compose up --build
```

For Vercel select frontend as the project root and set NEXT_PUBLIC_API_URL to the HTTPS origin of a persistent API host. Set ORIGINS on the API to the exact frontend origin. Deploy the backend separately with a persistent DB_PATH, TLS proxy, API_KEY and one API process. Review [security boundaries](SECURITY.md) before deployment. The Linux CI job starts both Compose services with health checks, checks scanned PDF extraction and concurrent search, then restarts the API and checks persisted data. The dedicated Railway deployment uses a different Dockerfile.

If a request fails, check the API origin, allowed origin, API key and model cache. For a rejected benchmark lower count, dimensions, batch or repetitions. The default cap is eight million input elements and six times that in repeated work units. Rebuild Mojo on the destination CPU if unavailable. The console shows bounded recent lists. Use API pagination for larger collections.

### Hosted deployment

Run `sh scripts/railway.sh` from a Railway-linked checkout with an api service and a volume mounted at /data. Set ORIGINS to your Vercel production origin, expose port 8000, and enable idle sleep. The script uploads just backend sources, pinned dependencies and kernel source. It compiles and checks Mojo on Linux x86-64-v3. Railway deploys are manual. Vercel builds frontend from main automatically. Set NEXT_PUBLIC_API_URL to the Railway origin and NEXT_PUBLIC_WORKSPACES to 1. Without an API origin Vercel serves the browser demo.

The hosted model choices are all-MiniLM-L6-v2 and paraphrase-MiniLM-L3-v2. Both are quantized, use 384 dimensions, and are pinned by revision and artifact checksum. The backend keeps one encoder loaded at a time to bound memory. Each collection retains its selected model even when the default changes.

The hosted API caps benchmark datasets at two million elements and checks workspace size before writes. The shared trial infrastructure has limited capacity. Back up important data independently.

## Roadmap and license

Future work includes stronger parser isolation, account recovery and replicated storage. See [contributing](CONTRIBUTING.md), [changes](CHANGELOG.md) and the [MIT license](LICENSE).
