FROM python:3.12-slim AS kernel
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev && pip install --no-cache-dir mojo==1.3.0
WORKDIR /app
COPY mojo/compile.py mojo/kernel.mojo mojo/
RUN python mojo/compile.py --target-cpu x86-64-v3 && ldd mojo/kernel.so

FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr-eng tesseract-ocr libgomp1 && rm -rf /var/lib/apt/lists/*
COPY backend/requirements.txt .
RUN grep -Ev '^(pytest|httpx|sentence-transformers|torch|transformers)==' requirements.txt > deploy.txt && pip install --no-cache-dir -r deploy.txt onnxruntime==1.32.0 tokenizers==0.23.3
COPY --from=kernel /app/mojo/kernel.so /app/mojo/compile-ms.txt mojo/
COPY backend/ backend/
RUN python -m backend.verify && python backend/download.py
ENV MODELS=sentence-transformers/all-MiniLM-L6-v2,sentence-transformers/paraphrase-MiniLM-L3-v2 WORKSPACE_DIR=/data/workspaces DB_PATH=/tmp/empty.db MINILM_ONNX=/app/minilm MAX_ELEMENTS=2000000 OPENBLAS_NUM_THREADS=1 TOKENIZERS_PARALLELISM=false PORT=8000
RUN useradd -m vectorx
CMD ["sh","-ec","mkdir -p /data/workspaces && chown vectorx /data/workspaces && exec su -s /bin/sh vectorx -c 'exec python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --limit-concurrency 128 --timeout-keep-alive 2 --no-access-log'"]
