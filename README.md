<div align="center">

<a href="https://vextorx.vercel.app/showcase"><img src="docs/assets/banner.svg" alt="VectorX | Search documents and photos. Trace answers. Measure engines." width="100%" /></a>

[**Try live collection**](#try-it-without-signing-in) · [Explore a result](#explore-a-result) · [**Open VectorX**](https://vextorx.vercel.app/showcase) · [Studio](https://vextorx.vercel.app/studio) · [API docs](https://api-production-2a3a559e.up.railway.app/docs) · [Local setup](#quick-start-local-development)

[![Next.js 16 App Router](https://img.shields.io/badge/Next.js-16_App_Router-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](frontend/app)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](frontend/components)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-0891B2?style=for-the-badge&logo=tailwindcss&logoColor=white)](frontend/package.json)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)](backend/requirements.txt)

[![FastAPI 0.170](https://img.shields.io/badge/FastAPI-0.170-0F766E?style=for-the-badge&logo=fastapi&logoColor=white)](backend/main.py)
[![Mojo 1.3.0](https://img.shields.io/badge/Mojo-1.3.0-C2410C?style=for-the-badge)](mojo)
[![USearch HNSW](https://img.shields.io/badge/HNSW-USearch_2.26-6D28D9?style=for-the-badge)](backend/approximate.py)
[![MIT license](https://img.shields.io/badge/License-MIT-D97706?style=for-the-badge)](LICENSE)

</div>

---

# VectorX

Why did one report beat another—was it an exact code match or shared meaning? In **VectorX**, you can search documents and photos, trace answers back to exact passages, inspect how BM25 and vector similarity fused the ranking, and benchmark the CPU kernels doing the math on the same data.

**VectorX** is a self-hosted semantic search console by **Amjad Azward**. Local mode targets one trusted workspace. The hosted console runs on Vercel and separates browser workspaces backed by Railway (FastAPI, quantized MiniLM via ONNX Runtime, Mojo, NumPy, Python, and a persistent SQLite database per workspace). The hosted service may take a moment to wake up.

> [!NOTE]
> Use non-sensitive sample files on the hosted console. A random key in browser local storage grants full access to your workspace—copy it from **Settings** before clearing site data or switching devices (there is no password recovery). Use that key as `X-API-Key` with the hosted API. Anyone can start a new workspace.

## Explore VectorX

| Workspace | What to try |
| --- | --- |
| [Live showcase](https://vextorx.vercel.app/showcase) | Search 12 fictional Luma Island field notes with hybrid retrieval and the 3D graph—no workspace key required. |
| [Studio](https://vextorx.vercel.app/studio) | Ask questions over your documents with FLAN-T5 Small or run text-to-image search with CLIP. |
| [Console](https://vextorx.vercel.app/dashboard) | Inspect vector counts, uploads, mean latency, queries/min, and active engine status. |
| [Collections](https://vextorx.vercel.app/collections) | Create MiniLM or manual collections, upload files, and browse stored vectors. |
| [Browser-only demo](https://vextorx.vercel.app/demo) | Process text on-device with no backend; passages are discarded on reload. |
| [API reference](https://api-production-2a3a559e.up.railway.app/docs) | Explore the hosted OpenAPI / Swagger endpoints. |

### Try it without signing in

1. Open [Luma Island field notes](https://vextorx.vercel.app/showcase) (12 fictional reports indexed in a dedicated read-only Railway database, collection 1).
2. Ask **“What happened to camera RC-07?”** (or pick a suggested prompt).
3. Expand **Why this result?** to inspect the semantic rank, BM25 rank, reciprocal rank fusion math, and literal word highlights.

[![VectorX public showcase searching the 12 fictional Luma Island field notes](docs/assets/showcase.png)](https://vextorx.vercel.app/showcase)

---

## Knowledge graph in motion

Each node represents a document (normalized sum of sampled chunk vectors) or an imported vector. Edges link each node to its three strongest neighbors by cosine similarity.

[![Rotating 3D document similarity graph highlighting Reef camera.txt and its closest neighbors](docs/assets/rotate.gif)](https://vextorx.vercel.app/visualizer)

## Workspace gallery

Select a view name to open the live workspace.

| [Console](https://vextorx.vercel.app/dashboard) | [Studio](https://vextorx.vercel.app/studio) |
| --- | --- |
| [![VectorX dashboard showing measured local activity, charts, and active Mojo engine](docs/dashboard.png)](docs/dashboard.png) | [![Studio answering a question from sample Python notes with source passages](docs/studio.png)](docs/studio.png) |
| Monitor latency, indexed vectors, recent searches, uploads, and the active engine. | Ask grounded questions with FLAN-T5 Small or search photo galleries with CLIP. |
| **[Search · Ranking explanation](https://vextorx.vercel.app/search)** | **[Visualizer · 3D knowledge graph](https://vextorx.vercel.app/visualizer)** |
| [![Search result for Reef camera.txt showing hybrid RRF formula, cosine score, and BM25 relevance](docs/assets/ranking.png)](docs/assets/ranking.png) | [![3D knowledge graph showing Reef camera.txt connected to Storm damage.txt and Reef nursery.txt](docs/assets/network.png)](docs/assets/network.png) |
| Expand **Why this result?** to inspect cosine, BM25, RRF fusion, and highlighted word matches. | Drag to rotate, adjust minimum cosine, and inspect each document’s closest neighbors. |

<details>
<summary><strong>Mobile workspace</strong></summary>

| Luma Island field notes |
| --- |
| ![Mobile showcase view of Luma Island field notes with suggested questions and search](docs/assets/phone.png) |

</details>

<details>
<summary><strong>Sample document connections graph</strong></summary>

![Document connections graph linking plan.txt, mission.pdf, and weather.txt with cosine scores](docs/connections.png)

</details>

---

## Try Studio

1. Create a MiniLM collection under [Collections](https://vextorx.vercel.app/collections). Upload a short report in [Documents](https://vextorx.vercel.app/documents).
2. Open [Studio](https://vextorx.vercel.app/studio) and ask **“What date was the release scheduled for?”** Expand the numbered passages to verify the answer.
3. Choose **Image search**, create a gallery, and add a few photos. Try **“a narrow road between trees”** even if the file is named `IMG_0042.jpg`.

| Feature | How it works | Where it runs |
| --- | --- | --- |
| Ask documents | Hybrid search retrieves three passages. FLAN-T5 Small reads the first 350 characters from each. A draft must appear in a source or the console shows a labeled excerpt. | API retrieval + browser generation |
| Image search | CLIP encodes images and descriptions in the same 512-dimensional space. Galleries save filenames, previews, and embeddings. | Browser encoding + API ranking |
| Hybrid search | SQLite FTS5 BM25 and vector similarity contribute separate ranks. Inspect both in Search. | API |
| Passkey accounts | Open a separate workspace with a compatible WebAuthn PRF passkey under **Settings**. | Hosted console |
| Multi-server search | Both SDKs distribute writes and merge exact results across API nodes. | Your client + servers |
| Cloud objects | Import a document with a signed GET link or export results with a signed PUT link. | Python client |

> [!TIP]
> First use in Studio downloads roughly **90 MB** for answers (`flan-t5-small`) and **150 MB** for both CLIP encoders (`clip-vit-base-patch32`). These optional models come from pinned Hugging Face revisions and run through WebAssembly. Browser caching and memory limits vary. Questions run independently, and the last ten turns stay in the open Studio view. A matching quotation can still be irrelevant—always check the source passage. Image uploads accept up to **12 JPEG, PNG, or WebP files** (≤ **5 MiB** each); originals stay on your device.

---

## Explore a result

### Choosing a search mode

| Mode | Use it for | Score |
| --- | --- | --- |
| **Exact** | Exhaustive vector ranking and distance thresholds | Selected metric |
| **Hybrid** | Text queries with names, codes, or specialized vocabulary | Reciprocal rank fusion (higher is better) |
| **HNSW** | Approximate candidates followed by exact reranking | Selected metric |

Hybrid mode takes up to **32 literal query terms** and the top `max(50, 5 × k)` eligible candidates from each ranking. Leave the distance threshold blank. SQL triggers keep the keyword index in sync, and SQLite must have FTS5 enabled. Startup migrates existing databases and indexes existing chunks—back up your database before upgrading.

<details>
<summary><strong>How VectorX computes hybrid reciprocal rank fusion</strong></summary>

Each appearance in the semantic or BM25 ranking contributes a reciprocal rank term, and missing ranks contribute zero:

$$
\mathrm{RRF}(d) = \sum_{r \in \{\mathrm{semantic},\,\mathrm{BM25}\}} \frac{1}{60 + \mathrm{rank}_r(d)}
$$

Highlighted words in **Why this result?** show literal overlap—they do not measure how much an individual word influenced an embedding.

</details>

### Investigate rankings, PDFs, and connections

- **Why this result?** — In [Search](https://vextorx.vercel.app/search), expand **Why this result?** to inspect how the metric or rank fusion determined the order alongside highlighted literal overlap.
- **Preview PDF** — Under a Search or Studio passage, choose **Preview PDF**. The current tab remembers the last three PDFs uploaded from Documents until reload; otherwise select the original file. The browser verifies its SHA-256 digest against the indexed document before opening it locally. PDF.js estimates the best page and highlights matching words on its text layer (scans without a text layer keep highlights in the extracted passage).
- **3D knowledge graph** — In [Visualizer](https://vextorx.vercel.app/visualizer), open **3D knowledge graph** and click **Map connections**. Drag to rotate, select a node, and adjust the minimum cosine. The graph combines the three strongest neighbors per node, so popular nodes can have more than three links. Edges indicate similarity only. For responsiveness, it samples the first **300 vectors** or **500,000 coordinates** (whichever comes first) and displays at most **48 nodes**.

### Hosted passkey sign-in

Under **Settings → Passkey accounts**, create a new account with a discoverable passkey that supports **WebAuthn PRF**. The passkey derives a workspace key for this site, opens a separate database, and leaves your original data untouched. Sign out to return to the original browser workspace. Passkey sessions use tab storage; a copied key still grants full access, so keep a secure backup. The account name is a label in your passkey manager—there is no email login or recovery service.

---

## Retrieval quality & benchmarks

Open [Benchmarks](https://vextorx.vercel.app/benchmarks) and expand **Retrieval quality**. Change the seed or dataset size, select **Measure recall**, and export the JSON run.

[![Retrieval quality benchmark comparing exact cosine search against USearch HNSW with 98.8% recall at 10](docs/assets/recall.png)](docs/assets/recall.png)

The screenshot above comes from a seeded run (`count=1000`, `dimension=128`, `queries=16`, `k=10`, `seed=42`, float32, cosine, one warm-up query) on **NumPy 2.6.0** and **USearch 2.26.6**. Index build took **61.50 ms** (data SHA-256 `1534ce8bd462a2d3db7dbecd05e3b82aaa8f60ae7cd6f4be6d51eed748a61fc3`).

| Method | Recall@10 | Median query | P95 query |
| --- | ---: | ---: | ---: |
| Exact (NumPy reference) | 1.0000 | 0.137 ms | 0.233 ms |
| HNSW (USearch) | 0.9875 | 0.194 ms | 0.398 ms |

[Raw JSON for this run](docs/assets/recall-42.json)

Run the same benchmark against a default local API instance:

```sh
curl http://localhost:8000/api/v1/benchmarks/recall \
  -H 'Content-Type: application/json' \
  -d '{"count":1000,"dimension":128,"queries":16,"k":10,"seed":42}'
```

NumPy exhaustive cosine search supplies the reference top K. USearch HNSW selects up to `5 × k` candidates (minimum 32, bounded by collection size), and NumPy reranks them. Recall is the fraction of reference neighbors recovered across all queries. The JSON includes per-query timings, median/p95, index build time, package versions, and a digest of the generated float32 data. This synthetic test excludes document ingestion, model inference, storage, and networking.

### Engine scoring latency

One local Apple silicon run scored **1,000 random 384-dimensional vectors** against one cosine query (`seed=42`, 1 warm-up, 5 timed batches):

| Engine | Mean batch latency |
| --- | ---: |
| NumPy | 0.224 ms |
| Mojo | 0.241 ms |
| Python | 19.845 ms |

These small samples describe that run only; latency varies by hardware and environment.

<details>
<summary><strong>How VectorX measures latency and bridge overhead</strong></summary>

The benchmark lab reports full batch time, input initialization, validation, and execution separately. Execution includes device transfers and the native call. The bridge estimate times 100 zero-row calls with the same Mojo ABI and scales the mean to the batch size (it overlaps execution). Compilation time is recorded by the build script, and startup verification is timed when the server loads the kernel; neither enters batch latency. Model loading, storage, and ranking are excluded.

Speedup divides the first selected engine’s mean by each engine’s mean. RSS is a process snapshot in decimal MB. Percentiles need many samples to be useful. The dashboard measures end-to-end search work including lazy model initialization and reports requests in the last minute. Deleting a collection also deletes its search history.

</details>

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser / SDKs"]
    UI[Next.js console & Studio] --> Workers[Web Workers: CLIP, FLAN-T5, t-SNE/UMAP]
    SDK[Python & JS SDKs]
  end
  subgraph Server["FastAPI v1"]
    API[REST routes] --> Embed[Sentence Transformers / ONNX]
    Embed --> DB[(SQLite + FTS5 + HNSW snapshot)]
    API --> DB
    DB --> Scan[Exact pages of 512 / HNSW / BM25]
    Scan --> CPU[Mojo / NumPy / Python / MPS]
    CPU --> Rank[RRF or threshold & stable top K]
  end
  UI <-->|HTTPS / JSON| API
  SDK <-->|HTTPS / JSON| API
  Rank --> API
  classDef client fill:#150f29,stroke:#a887ff,color:#f5f3ff
  classDef server fill:#082233,stroke:#22d3ee,color:#ecfeff
  class UI,Workers,SDK client
  class API,Embed,DB,Scan,CPU,Rank server
```

### Repository layout

| Directory | Contents |
| --- | --- |
| `backend/` | FastAPI routes, ingestion, OCR, engine selection, HNSW, benchmarks, SQLite schema upgrades (`user_version` migrations), and Pytest suite. SQLAlchemy uses parameter binding and foreign key cascades; float32 vectors use little-endian binary blobs. |
| `frontend/` | Next.js App Router pages, TypeScript components, Tailwind CSS, Radix button, Lucide icons, Recharts, Motion, TanStack Query, browser workers, and Playwright tests. Use <kbd>Ctrl</kbd>/<kbd>Cmd</kbd> + <kbd>K</kbd> for quick navigation. |
| `mojo/` | Float32 SIMD CPU kernel, C ABI wrapper, and build script. |
| `sdk/` | Python and JavaScript clients, signed cloud object transfers, and multi-server sharding ([client guide](sdk/README.md)). |
| `scripts/` & `datasets/` | Seeding scripts, load check, acceptance test, Railway deploy script, sample Markdown notes (`datasets/sample/`), and Luma Island field notes (`datasets/showcase/`). |
| `docs/` | Screenshots, animations, raw recall data, and [dependency notices](docs/third-party.md). `Info.md` is the original project brief. |

---

## Engines, ranking & limits

<details>
<summary><strong>Mojo, MPS, NumPy, and Python engine selection</strong></summary>

- **Auto** loads the Mojo shared library only after verifying fixed-seed scores and normalization against NumPy (abs/rel tolerance `0.00002`). Without a verified library, Auto falls back to NumPy. An explicit unavailable engine returns an error. Rebuild the kernel before restarting the API after toolchain changes.
- The C ABI passes contiguous Float32 memory through `ctypes`. Four-lane SIMD handles complete groups and a scalar loop handles tails. Floating-point reduction order can change near ties.
- **Host compatibility** — Verified on macOS 26.5.2 ARM64 with Apple clang 17. See the [Mojo requirements](https://mojolang.org/docs/requirements/) and [installation guide](https://mojolang.org/install/). On Intel macOS use reference engines or run the API and kernel on a supported Linux machine with a C linker. The default Docker container uses NumPy. Railway compiles Mojo for Linux `x86-64-v3` (CPU-only).
- **MPS** — On compatible Macs, select MPS to score vectors and normalize them on the Apple GPU through PyTorch. The API verifies numerical results before advertising MPS. Auto still prefers verified Mojo CPU or NumPy.

</details>

<details>
<summary><strong>HNSW persistence, metrics, and visualization limits</strong></summary>

- **HNSW** (USearch) supports approximate cosine, dot, or Euclidean retrieval and builds an index on first use. Each workspace saves its latest graph in SQLite with a checksum, collection version, and metric; mutations invalidate it. The process keeps one hot index. Hosted snapshots are skipped when the estimated database plus graph would reach **11 MB**. Search reranks `max(32, 5 × k)` candidates (bounded by collection size) and applies filters. Use Exact search for exhaustive filtering or Manhattan distance. HNSW accepts up to **50,000 vectors** and **4 million elements**.
- **Metrics & ties** — Cosine and dot rank highest first (minimum threshold). Euclidean and Manhattan rank lowest first (maximum threshold). A zero vector normalizes to zero and scores zero for cosine. Ties retain vector ID order. Metadata filters require exact equality on all supplied fields.
- **Pagination & projections** — Browse vectors in pages of 100. Visualizer pages through the full collection with 100–1,000 vectors per view plus an optional query. PCA is computed per page (randomized subspace for wide matrices). t-SNE and UMAP run in a browser worker on up to 32 principal components (requires ≥ 5 points; results may vary between runs). All projections can distort distances; neighbor markings use original dimensions for the visible page. In 3D, use yaw and pitch to rotate the view.

</details>

## Tech stack

| Layer | Implementation | Source |
| --- | --- | --- |
| Interface | Next.js 16.5.3, React 19.3.1, TypeScript 5.9.3, Tailwind CSS 4.3.5, PDF.js 6.5.438 | [Frontend](frontend/app) · [Dependencies](frontend/package.json) |
| Client ML & charts | Transformers.js 4.4.0, Recharts 3.11.3, TanStack Query 5.109.0, Motion 15.0.3, umap-js, @keckelt/tsne | [Components](frontend/components) |
| Compute & storage | Python 3.12.16, FastAPI 0.170.1, SQLAlchemy 2.1.10, NumPy 2.6.0, USearch 2.26.6, SQLite + FTS5 | [Backend](backend) · [Pins](backend/requirements.txt) |
| Embeddings | Sentence Transformers 6.3.0, Torch 2.16.0 (`all-MiniLM-L6-v2`); hosted ONNX Runtime (`all-MiniLM-L6-v2`, `paraphrase-MiniLM-L3-v2`) | [Backend](backend) · [Dockerfile](backend/host.Dockerfile) |
| Native CPU | Mojo 1.3.0, contiguous Float32 buffers, 4-lane SIMD, C ABI via `ctypes` | [Mojo kernel](mojo) |

Verified locally with Node 25.9.0 (CI uses Node 24).

---

<a id="run-locally"></a>

## Quick start (local development)

### Prerequisites

- `uv`, Node.js 24 (or compatible), `npm`, and `make`.
- For local scanned-PDF OCR, install Tesseract with English language data on `PATH` (included in Docker and Railway images).

### 1. Clone the repository

```sh
git clone https://github.com/AmjadAzward/vextorX.git
cd vextorX
```

### 2. Choose a setup

#### Option A · Full workspace

```sh
make setup
make mojo     # optional on supported hardware
make dev
```

Open [the console](http://localhost:3000) and [Swagger](http://localhost:8000/docs). In a second terminal, run `make seed` once against an empty workspace, then select **Engineering notes** in Search and try **“How can I process a huge file in Python?”** (the four sample Markdown files are original content).

The first model-backed collection or embedding downloads `all-MiniLM-L6-v2` (384-dimensional normalized embeddings), which can take several minutes. After caching, start with `HF_HUB_OFFLINE=1 make dev` for offline use. Set `MODELS` to a comma-separated allowlist of trusted model IDs. Dimensions are detected at creation; use a manual collection with an explicit dimension to skip the model completely.

#### Option B · Docker Compose

Copy `.env.example` to `.env` for API and Compose overrides, then run:

```sh
docker compose up --build
```

Compose binds both ports to loopback and mounts a named volume for SQLite and the model cache.

#### Option C · Python & JavaScript SDKs

See the [Python and JavaScript client guide](sdk/README.md) for uploads, signed cloud GET/PUT transfers, and multi-server sharding. Run `.venv/bin/python -m sdk.check` (with Node.js 24) to verify cross-language routing against two temporary servers.

---

## API examples

These examples assume local unauthenticated access. Add an `X-API-Key` header if enabled, and replace `1` with the collection ID returned by the API.

```sh
base=http://localhost:8000/api/v1
curl "$base/engines"
curl "$base/collections" -H 'Content-Type: application/json' -d '{"name":"Notes"}'
curl "$base/documents/upload?collection_id=1" -F file=@datasets/sample/ai.md
curl "$base/search" -H 'Content-Type: application/json' \
  -d '{"collection_id":1,"query":"related meanings","engine":"auto","k":5,"filters":{"source":"ai.md"}}'
curl "$base/benchmarks" -H 'Content-Type: application/json' -d '{"count":1000,"dimension":384}'
```

### Upload, import & query limits

- **Formats**: TXT, Markdown, CSV, JSON, PDF, or DOCX. Uploads are synchronous (one request per file; console uploads multiple files sequentially). Progress tracks transferred bytes; indexing starts after transfer.
- **Per-file limits**: **5 MiB**, **100 PDF pages**, and **512 chunks** per file (size and overlap count characters; long chunks may be truncated by the model). Duplicate bytes are rejected within a collection. Deleting a document removes its chunks and vectors.
- **OCR**: Docker and Railway images include English Tesseract OCR for up to **8 image-only pages** within the parser time limit. Split longer scans before upload.
- **Vectors & queries**: Import manual 2D+ arrays such as `[{"vector":[1,0],"model":"manual","metadata":{"group":"A"}}]` (keep each import below **2,000 rows** and **5 MiB**). Exports contain vectors, model, and metadata. Supply `vector` instead of `query` for raw searches. Batch search accepts up to **32** search objects. List endpoints support `limit` and `offset`. See [OpenAPI](http://localhost:8000/openapi.json) for all routes.

## Commands and testing

| Make target | Manual equivalent |
| --- | --- |
| `make setup` | `uv venv -p 3.12 && uv pip install -r backend/requirements.txt && npm ci --prefix frontend` |
| `make init` | `.venv/bin/python -m backend.storage` |
| `make mojo` | `uv pip install mojo==1.3.0 && sh mojo/build.sh` |
| `make dev` | `.venv/bin/python -m uvicorn backend.main:app` and `npm --prefix frontend run dev -- -H localhost` in separate shells |
| `make test` | `.venv/bin/python -m pytest -q && npm --prefix frontend test` |
| `make build` | `.venv/bin/python -m compileall -q backend && npm --prefix frontend run build` |
| `make benchmark` | `.venv/bin/python -m backend.bench` |
| `make seed` | `.venv/bin/python scripts/seed.py` |
| `make smoke` | `cd frontend && npx playwright test tests/smoke.spec.ts` |

- **End-to-end tests**: Run `cd frontend && npx playwright install chromium` once. With both services running on default ports against a disposable database, run `make smoke` (writes a collection, document, search history, and benchmark) or `npx playwright test tests/explore.spec.ts` (HNSW, pagination, rotation, nonlinear projections). The standalone demo test expects `DEMO_URL` pointing at `/demo`. Backend tests use a temporary database and the real default model; Mojo, MPS, and OCR tests skip when unavailable.
- **Local concurrency check**: Run `.venv/bin/python scripts/load_check.py` against a disposable local API (40 exact searches, 4 clients, 500 vectors). One Apple silicon run completed in **0.30 s** (27.01 ms median, 46.65 ms p95); excludes document ingestion and does not establish production capacity.

---

## Deployment

| Environment | How it works |
| --- | --- |
| [Vercel frontend](https://vextorx.vercel.app) | Select `frontend` as project root. Auto-deploys from `main`. Set `NEXT_PUBLIC_API_URL` to the HTTPS API origin and `NEXT_PUBLIC_WORKSPACES=1`. Without an API origin, Vercel serves the browser-only `/demo`. Never place keys in `NEXT_PUBLIC_` variables. |
| Railway API | Run `sh scripts/railway.sh` from a Railway-linked checkout with an `api` service and a volume mounted at `/data`. Set `ORIGINS` to your exact Vercel origin, expose port `8000`, and enable idle sleep. Uploads backend sources, pinned deps, and kernel source; compiles and verifies Mojo on Linux `x86-64-v3`. Deployments are manual. |
| Self-hosted / Compose | Set `DB_PATH` on a persistent volume, `ORIGINS`, `API_KEY`, a TLS proxy, and one API process. Review [security boundaries](SECURITY.md) before exposing publicly. Linux CI builds Compose, checks scanned PDF extraction, runs concurrent search, restarts the API, and verifies persisted data. |

<details>
<summary><strong>Seed a public read-only showcase</strong></summary>

1. Generate a fresh 64-character lowercase hexadecimal workspace key.
2. Set it as the server-only secret `VECTORX_SHOWCASE_KEY` in the frontend deployment and in your seeding shell.
3. Set `API_URL` in the shell to the same trusted HTTPS origin as `NEXT_PUBLIC_API_URL`.
4. Run `.venv/bin/python scripts/seed_showcase.py` once against an empty hosted workspace (repeated runs skip identical documents).

Reserve this workspace for public samples only. The showcase reads collection 1, accepts text searches, and never needs a visitor’s workspace key.

</details>

**Hosted runtime & troubleshooting**

- Hosted model choices are quantized `all-MiniLM-L6-v2` and `paraphrase-MiniLM-L3-v2` (384 dimensions, pinned by revision and artifact checksum). One encoder stays loaded at a time to bound memory; each collection retains its selected model even when the default changes.
- Hosted API caps benchmark datasets at **2 million elements** and checks workspace size before writes. Default local benchmark cap is **8 million input elements** (6× in repeated work units). The shared trial infrastructure has limited capacity—back up important data independently.
- For local Next.js, set `NEXT_PUBLIC_API_URL` in the shell or `frontend/.env.local` before building; supply keys via **Settings**. If a request fails, check the API origin, allowed origin, API key, and model cache. The console displays bounded recent lists; use API pagination for larger collections.

## Documentation

| Guide | What it covers |
| --- | --- |
| [SDK client guide](sdk/README.md) | Python and JS clients, signed S3-style GET/PUT transfers, and client-side sharding |
| [Security boundaries](SECURITY.md) | Capability keys, parser limits, quotas, WebAuthn PRF passkeys, and deployment hardening |
| [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) | Development workflow, kernel benchmarks, acceptance tests, and release history |
| [Third-party notices](docs/third-party.md) · [Project brief](Info.md) | Dependency licenses, bundled browser models, and original design brief |

## Roadmap & license

Future work includes stronger parser isolation, account recovery, and replicated storage.

Created by **Amjad Azward**. Original code and sample documents are licensed under [MIT](LICENSE).
