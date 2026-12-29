FROM python:3.12-slim AS kernel
RUN apt-get update && apt-get install -y --no-install-recommends gcc libc6-dev && pip install --no-cache-dir mojo==1.3.0
WORKDIR /app
COPY mojo/kernel.mojo mojo/
RUN mojo build --target-cpu x86-64-v3 --emit shared-lib mojo/kernel.mojo -o mojo/kernel.so && ldd mojo/kernel.so

FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN grep -Ev '^(pytest|httpx|sentence-transformers|torch|transformers)==' requirements.txt > deploy.txt && pip install --no-cache-dir -r deploy.txt onnxruntime==1.32.0 tokenizers==0.23.3
COPY --from=kernel /app/mojo/kernel.so mojo/
COPY backend/ backend/
RUN python -m backend.verify && python backend/download.py
ENV WORKSPACE_DIR=/data/workspaces DB_PATH=/tmp/empty.db MINILM_ONNX=/app/minilm MAX_ELEMENTS=2000000 OPENBLAS_NUM_THREADS=1 TOKENIZERS_PARALLELISM=false PORT=8000
RUN useradd -m vectorx
CMD ["sh","-ec","mkdir -p /data/workspaces && chown vectorx /data/workspaces && exec su -s /bin/sh vectorx -c 'exec python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --limit-concurrency 24 --no-access-log'"]
