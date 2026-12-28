# VECTORX — High-Performance Vector Search Engine

## 1. Your role

Act as a senior systems engineer, AI infrastructure engineer, full-stack developer, UI/UX designer, DevOps engineer and software architect.

Build a complete, production-oriented, open-source application named **VectorX**.

Tagline: **Search smarter. Compute faster.**

VectorX is a high-performance vector search, semantic retrieval and benchmarking platform that uses Mojo for performance-critical computations and Python for API orchestration.

Build the entire application inside a single repository. Do not stop at scaffolding, planning, placeholder components or mock implementations.

## 2. Project objectives

Create a functional vector search platform capable of:

- Generating vector embeddings from text and documents.
- Storing and indexing high-dimensional vectors.
- Performing similarity searches.
- Retrieving semantically relevant documents.
- Executing optimized numerical operations using Mojo.
- Comparing Mojo, Python and NumPy performance.
- Monitoring system performance through an interactive dashboard.
- Providing a documented REST API for external applications.
- Supporting local development and self-hosted deployment.

The project must demonstrate genuine systems engineering, AI infrastructure and performance optimization.

## 3. Technology stack

### Frontend

- Next.js with App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- Lucide React
- Recharts
- Framer Motion for subtle animations
- TanStack Query

### Backend

- Python
- FastAPI
- Uvicorn
- Pydantic
- SQLAlchemy
- SQLite for local persistence
- NumPy
- Sentence Transformers
- Pytest

### Compute engine

- Mojo
- SIMD operations where supported
- Parallel computation where supported
- Optimized memory access
- CPU-based numerical operations
- Optional GPU acceleration only when genuinely supported and tested

### Infrastructure

- Docker
- Docker Compose
- GitHub Actions
- OpenAPI / Swagger
- Vercel-compatible frontend
- Environment-based configuration

Use mutually compatible, stable dependency versions. Pin dependencies and document the selected versions.

## 4. Hardware compatibility

The development environment may be an older Intel-based MacBook Air running macOS.

Before implementation:

1. Detect the operating system and CPU architecture.
2. Check the current official Mojo installation requirements.
3. Verify supported hardware and compiler versions.
4. Do not assume Mojo runs natively on Intel macOS.
5. Provide a compatible Linux development or remote execution option where necessary.
6. Implement a Python/NumPy fallback engine.
7. Ensure the application remains usable when Mojo is unavailable.

The dashboard must clearly identify the active compute engine.

Never label fallback Python execution as Mojo execution.

## 5. System architecture

Use a modular architecture:

```text
Frontend Dashboard
        |
        v
FastAPI REST API
        |
        v
VectorX Engine Interface
        |
        +---------------------+
        |                     |
        v                     v
   Mojo Engine          Python/NumPy Engine
        |                     |
        +----------+----------+
                   |
                   v
          Vector Index Layer
                   |
                   v
          Persistent Storage
```

Keep frontend, API, compute engine, persistence and benchmarking modules independent.

Implement a consistent engine interface that allows switching between available compute backends.

Use an officially supported Mojo interoperability mechanism if available. Otherwise, implement a documented subprocess or compiled executable bridge with validated inputs, timeouts and structured outputs.

Do not invent unsupported Mojo APIs.

## 6. Core vector engine

Implement the following operations:

### Similarity metrics

- Cosine similarity
- Euclidean distance
- Manhattan distance
- Dot product
- Vector normalization

### Vector operations

- Vector addition
- Vector subtraction
- Scalar multiplication
- Batch similarity calculations
- Top-K result selection
- Dimension validation
- Floating-point validation

### Search capabilities

- Exact nearest-neighbor search
- Brute-force vector search
- Batch vector queries
- Configurable Top-K retrieval
- Similarity threshold filtering
- Metadata filtering
- Collection-specific searches

Implement approximate nearest-neighbor indexing as an optional extension if it can be implemented correctly and tested.

Prioritize numerical correctness before optimization.

Handle zero-length vectors, zero norms, invalid dimensions, NaN values, infinity and empty collections safely.

Document the ranking direction for each similarity or distance metric.

## 7. Mojo compute engine

Create a dedicated Mojo implementation for supported numerical operations.

Implement:

- Cosine similarity
- Euclidean distance
- Dot product
- Vector normalization
- Batch similarity calculations
- Top-K retrieval where practical

Optimize using supported Mojo features such as:

- SIMD vectorization
- Contiguous memory layouts
- Loop optimization
- Parallel execution
- Efficient numerical types

Handle SIMD remainder elements correctly when dimensions are not divisible by the SIMD width.

Include a build script and a small standalone verification program.

Use Float32 consistently where appropriate and document precision trade-offs.

Validate Mojo results against NumPy using numerical tolerance tests.

Do not claim GPU acceleration unless it is actually implemented and verified.

## 8. Python and NumPy engines

Create two independent reference implementations:

1. Pure Python implementation.
2. Optimized NumPy implementation.

Both must support the same core operations as the Mojo engine.

Implement engine selection:

- Auto
- Mojo
- NumPy
- Pure Python

Auto mode should select an available, verified engine.

Explicitly requesting an unavailable engine should return a clear error rather than silently switching engines.

## 9. Embedding generation

Integrate Sentence Transformers to generate semantic text embeddings.

Use a lightweight default model such as:

```text
sentence-transformers/all-MiniLM-L6-v2
```

Support:

- Single text embedding
- Batch embedding generation
- Automatic dimension detection
- Model configuration
- Embedding normalization
- Model loading status
- Lazy model initialization
- Optional local model caching

The default model should produce 384-dimensional embeddings.

Do not hardcode dimensions for other models.

Do not require paid AI APIs or API keys for the default workflow.

Document the initial model download requirement and offline usage limitations.

## 10. Collections management

Allow users to create and manage independent vector collections.

Each collection should contain:

- Unique ID
- Collection name
- Description
- Vector dimension
- Similarity metric
- Embedding model identifier
- Vector count
- Creation date
- Last updated date
- Optional metadata

Features:

- Create collection
- Edit collection metadata
- Delete collection
- Clear collection
- View collection statistics
- Browse stored vectors
- Import vectors
- Export vectors
- Search within a collection

Prevent vectors with incompatible dimensions or embedding models from being inserted into an existing collection.

## 11. Document ingestion

Support uploading and processing:

- PDF
- TXT
- Markdown
- CSV
- JSON
- DOCX

Implement the following pipeline:

```text
Upload Document
      |
      v
Validate File
      |
      v
Extract Text
      |
      v
Clean and Normalize
      |
      v
Split into Chunks
      |
      v
Generate Embeddings
      |
      v
Store and Index Vectors
      |
      v
Enable Semantic Search
```

Include:

- Drag-and-drop uploads
- Multiple file uploads
- Upload progress
- Processing status
- Configurable chunk size
- Configurable chunk overlap
- Duplicate detection
- File size limits
- Document deletion
- Metadata extraction
- Document preview
- Source references
- Clear extraction error messages

For scanned PDFs without extractable text, display an appropriate warning. OCR is an optional extension.

Treat uploaded documents as untrusted data.

## 12. Semantic search playground

Create an interactive search interface.

Users should be able to:

- Select a collection.
- Enter a natural-language query.
- Choose a similarity metric where compatible.
- Select an available compute engine.
- Configure Top-K.
- Set a similarity threshold.
- Apply metadata filters.
- Execute a search.
- View ranked results.

Each result should display:

- Rank
- Document title
- Relevant text chunk
- Similarity score or distance
- Source document
- Metadata
- Query execution time
- Active compute engine

Provide JSON result inspection and export.

Use accurate metric labels rather than presenting every distance as a percentage.

## 13. Performance benchmarking laboratory

Create a dedicated benchmarking page that compares:

- Pure Python
- NumPy
- Mojo

Allow users to configure:

- Number of vectors
- Vector dimensions
- Similarity metric
- Number of iterations
- Batch size
- Random seed
- Warm-up iterations
- Compute engine

Suggested dataset sizes:

- 100
- 1,000
- 10,000
- 100,000
- 1,000,000, subject to available memory

Suggested dimensions:

- 128
- 256
- 384
- 512
- 768
- 1024
- 1536

Measure actual:

- Execution time
- Average latency
- Median latency
- P95 latency
- P99 latency
- Throughput
- Operations per second
- Memory usage where measurable
- Speedup relative to the selected baseline

Display results using:

- Horizontal bar charts
- Line charts
- Comparison tables
- Historical benchmark records
- Downloadable CSV and JSON reports

Separate compilation time, initialization time, interoperability overhead and compute execution time where measurable.

Use identical input data and equivalent operations across engines.

Include warm-up runs and repeated measurements.

Set memory limits and workload limits to prevent system crashes.

Do not fabricate benchmark results, speedup claims or memory statistics.

Unavailable engines must be marked as unavailable.

## 14. Vector visualization

Create an interactive visualization page for exploring vector embeddings.

Include:

- Two-dimensional scatter plot
- Optional three-dimensional visualization
- PCA dimensionality reduction
- Optional t-SNE or UMAP
- Metadata-based color grouping
- Zoom and pan
- Hover tooltips
- Selected vector details
- Query vector highlighting
- Nearest-neighbor highlighting

Use actual stored embeddings.

Clearly explain that dimensionality reduction is an approximation and does not preserve every original distance.

## 15. Dashboard

Build a professional overview dashboard containing:

### KPI cards

- Total vectors
- Total collections
- Indexed documents
- Total search requests
- Average query latency
- Search throughput
- Active compute engine
- Engine availability

### Dashboard sections

- Search activity
- Vector growth over time
- Query latency trends
- Engine performance comparison
- Recent search activity
- Recent document uploads
- Collection distribution
- System health
- Quick actions

All statistics must originate from real application data.

Use meaningful empty states before data is available.

## 16. Application pages

Create the following routes:

```text
/
 /dashboard
 /collections
 /collections/[id]
 /documents
 /search
 /benchmarks
 /visualizer
 /activity
 /api-playground
 /settings
 /docs
 /about
```

### Landing page

Create a polished product landing page with:

- Hero section
- Product introduction
- Core capabilities
- Architecture overview
- Performance engineering explanation
- Technology stack
- Interactive product preview
- Open-source information
- Getting started section
- GitHub link when configured

Use factual claims only.

Do not advertise unmeasured performance improvements.

### Settings page

Include:

- Theme selection
- Default compute engine
- Default similarity metric
- Embedding model configuration
- Default Top-K
- Chunk size
- Chunk overlap
- Benchmark limits
- Data management
- System information

Persist appropriate preferences.

## 17. UI/UX design system

Create a premium developer-focused interface inspired by modern AI infrastructure and developer tools.

Visual direction:

- Minimalistic
- Professional
- Technical
- Modern
- Dark-first interface
- Fully supported light mode
- Clean typography
- Consistent spacing
- Subtle borders
- Restrained animations

Color palette:

```text
Background:     #09090B
Surface:        #111113
Card:           #18181B
Border:         #27272A
Primary:        #8B5CF6
Accent:         #22D3EE
Success:        #22C55E
Warning:        #F59E0B
Error:          #EF4444
Primary Text:   #FAFAFA
Secondary Text: #A1A1AA
```

Use Geist or Inter for interface typography and JetBrains Mono for technical data.

Include:

- Collapsible sidebar
- Global navigation
- Breadcrumbs
- Command palette
- Responsive tables
- Accessible dialogs
- Toast notifications
- Skeleton loading states
- Empty states
- Error states
- Keyboard navigation
- Mobile navigation
- Accessible color contrast

Avoid excessive gradients, glassmorphism, oversized headings and unnecessary decorative elements.

Do not use emojis as interface icons.

Use Lucide icons consistently.

The interface should look like a real developer product, not a generic AI-generated template.

## 18. REST API

Implement versioned API endpoints.

```text
GET    /api/v1/health
GET    /api/v1/system
GET    /api/v1/engines
GET    /api/v1/stats

GET    /api/v1/collections
POST   /api/v1/collections
GET    /api/v1/collections/{id}
PATCH  /api/v1/collections/{id}
DELETE /api/v1/collections/{id}

POST   /api/v1/collections/{id}/vectors
GET    /api/v1/collections/{id}/vectors
DELETE /api/v1/collections/{id}/vectors/{vector_id}

POST   /api/v1/embeddings
POST   /api/v1/embeddings/batch

POST   /api/v1/search
POST   /api/v1/search/batch

POST   /api/v1/documents/upload
GET    /api/v1/documents
GET    /api/v1/documents/{id}
DELETE /api/v1/documents/{id}

POST   /api/v1/benchmarks
GET    /api/v1/benchmarks
GET    /api/v1/benchmarks/{id}
DELETE /api/v1/benchmarks/{id}

GET    /api/v1/activity
GET    /api/v1/settings
PATCH  /api/v1/settings
```

Add job status endpoints where background processing is required.

Provide:

- Request validation
- Structured responses
- Pagination
- Appropriate HTTP status codes
- Error handling
- OpenAPI documentation
- Request IDs
- Configurable CORS
- Rate limiting for expensive operations
- API key authentication for exposed deployments

Never expose secrets in frontend code.

## 19. API playground

Create a built-in developer API playground.

Features:

- Endpoint selector
- HTTP method selector
- Request body editor
- Header configuration
- Execute request
- Formatted JSON response
- Response status
- Response time
- Copy request
- Copy response
- Generated cURL examples
- Generated Python examples
- Generated JavaScript examples

Ensure the playground only targets configured VectorX endpoints.

Do not allow unrestricted server-side URL fetching.

## 20. Database design

Implement persistent database models for:

- Collections
- Vectors
- Documents
- Document chunks
- Search history
- Benchmark runs
- Benchmark results
- Activity logs
- Application settings

Use appropriate primary keys, foreign keys and indexes.

Store vectors using a documented binary Float32 representation or another suitable efficient format.

Avoid unnecessary conversion of large vector datasets into JSON.

Implement database migrations.

Ensure collection and document deletion maintains data consistency.

## 21. Security and reliability

Implement:

- Input validation
- File type validation
- Upload size restrictions
- Safe filename handling
- Path traversal prevention
- SQL injection prevention
- Configurable CORS
- API authentication
- Rate limiting
- Request timeouts
- Safe subprocess execution
- Memory limits
- Benchmark workload restrictions
- Structured logging
- Secure environment variable handling

Use parameterized database queries.

Never execute uploaded files.

Do not log API keys, document contents or other sensitive data by default.

Keep local development simple while documenting production security requirements.

## 22. Repository structure

Create a monorepo similar to:

```text
VectorX/
├── frontend/
│   ├── app/
│   ├── components/
│   ├── hooks/
│   ├── lib/
│   ├── public/
│   ├── types/
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── engines/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── services/
│   │   ├── database/
│   │   └── main.py
│   ├── migrations/
│   ├── tests/
│   └── requirements.txt
├── mojo-engine/
│   ├── src/
│   ├── tests/
│   ├── benchmarks/
│   └── build.sh
├── datasets/
│   └── sample/
├── scripts/
├── docs/
├── .github/
│   └── workflows/
├── docker-compose.yml
├── .env.example
├── .gitignore
├── Makefile
├── README.md
├── CONTRIBUTING.md
├── SECURITY.md
├── CHANGELOG.md
└── LICENSE
```

Adjust the structure when technically necessary, but maintain clear separation of concerns.

## 23. Sample datasets

Provide reproducible sample datasets for testing.

Include:

- Technology articles
- Programming documentation
- Artificial intelligence concepts
- Data engineering concepts
- Synthetic vector datasets

Use original or appropriately licensed sample content.

Provide a seed script that creates a demo collection and generates actual embeddings.

Do not automatically populate the application with fake analytics or fabricated benchmark results.

## 24. Testing requirements

Implement comprehensive tests for:

- Similarity calculations
- Vector normalization
- Invalid vector dimensions
- Zero vectors
- Numerical precision
- SIMD remainder handling
- Engine availability
- Engine selection
- Collection CRUD
- Document ingestion
- Embedding generation
- Search ranking
- Metadata filtering
- API endpoints
- Benchmark calculations
- Data persistence
- Authentication
- Upload validation

Include cross-engine correctness tests comparing equivalent inputs and outputs.

Use deterministic random seeds.

Include frontend component tests and an end-to-end smoke test covering:

```text
Create collection
→ Upload document
→ Generate embeddings
→ Execute semantic search
→ Run benchmark
→ View results
```

Run all available tests before declaring the project complete.

Report tests that cannot run because of unsupported hardware or missing dependencies.

## 25. DevOps and deployment

Create:

- Frontend Dockerfile
- Backend Dockerfile
- Docker Compose configuration
- Optional supported Mojo build configuration
- Environment variable templates
- Development startup scripts
- Database initialization scripts
- GitHub Actions CI workflows
- Production build scripts

Provide commands for:

```bash
make setup
make dev
make test
make build
make benchmark
make seed
```

Also provide equivalent manual commands.

The frontend should be deployable to Vercel.

The backend and compute engine should run on a compatible persistent Linux host or container environment.

Do not assume Vercel can host long-running Mojo compute workloads.

Use configurable backend URLs and persistent storage.

## 26. Documentation

Create a professional GitHub README containing:

- VectorX branding
- Project introduction
- Features
- Architecture diagram
- Technology stack
- Screenshots after the application is functional
- Installation instructions
- Hardware compatibility
- Mojo setup
- Python fallback explanation
- API examples
- Benchmark methodology
- Actual benchmark results if measured
- Deployment instructions
- Troubleshooting
- Contribution guidelines
- Roadmap
- License

Use a clean, visually attractive README with relevant badges and diagrams.

Do not include fabricated badges, broken screenshot links or unsupported performance claims.

Use MIT as the default license for original project code and document third-party dependency licenses separately.

Project author: Amjad Azward.

## 27. Code quality requirements

- Use clean, maintainable architecture.
- Avoid unnecessary dependencies.
- Avoid duplicated logic.
- Use meaningful variable and function names.
- Apply consistent formatting.
- Use type annotations.
- Handle errors properly.
- Use reusable frontend components.
- Avoid hardcoded credentials.
- Avoid excessive or redundant comments.
- Do not leave TODO placeholders in core features.
- Do not implement nonfunctional buttons.
- Do not use mock APIs in the final application.
- Do not fabricate statistics.
- Do not silently ignore failed operations.
- Do not overwrite unrelated existing files.

## 28. Implementation workflow

Execute the project in the following phases:

### Phase 1 — Foundation

Inspect the environment, verify compatibility, initialize the repository and configure dependencies.

### Phase 2 — Core backend

Implement persistence, collection management, vector operations and reference engines.

### Phase 3 — Mojo integration

Implement, compile and validate the Mojo compute engine on supported hardware. Configure the fallback when unavailable.

### Phase 4 — AI capabilities

Implement embeddings, document ingestion and semantic search.

### Phase 5 — Benchmarking

Implement reproducible performance measurement and cross-engine comparisons.

### Phase 6 — Frontend

Build the landing page, dashboard, collections, documents, search, benchmarks, visualizer and remaining interfaces.

### Phase 7 — Integration

Connect every frontend feature to real backend endpoints.

### Phase 8 — Testing

Run unit tests, integration tests, numerical correctness tests and end-to-end tests.

### Phase 9 — Deployment

Prepare Docker, CI/CD, environment configuration and production builds.

### Phase 10 — Final audit

Inspect the entire repository, resolve errors, verify functionality and complete documentation.

Continue autonomously through all phases.

Ask for clarification only when an essential decision cannot reasonably be made or when an operation requires user approval.

## 29. Final acceptance criteria

The project is complete when:

- The frontend builds successfully.
- The backend starts successfully.
- Collections can be created and managed.
- Documents can be uploaded and processed.
- Real embeddings can be generated.
- Semantic search returns ranked results.
- Vector operations produce correct numerical outputs.
- Available compute engines can be selected.
- Mojo execution is verified on supported hardware or clearly reported as unverified.
- Python/NumPy fallback works.
- Benchmarks generate real measurements.
- The dashboard displays real statistics.
- Data persists across restarts.
- API documentation is available.
- Core tests pass.
- Docker and deployment configurations are documented.
- The README contains accurate setup instructions.
- No core functionality relies on mock data.

## 30. Final delivery report

After implementation, provide:

1. Completed project summary.
2. Final repository structure.
3. Implemented features.
4. Technology stack and dependency versions.
5. Active compute engine and compatibility status.
6. Build and test results.
7. Actual benchmark results, if available.
8. Local startup commands.
9. Deployment instructions.
10. Known limitations and unresolved issues.

Clearly distinguish completed, tested, untested and unavailable functionality.

Do not claim the application is production-ready unless the relevant requirements have actually been verified.

Start building VectorX now. Create the complete working repository rather than returning only an explanation or implementation plan.