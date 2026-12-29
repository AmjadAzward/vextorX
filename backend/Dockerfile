FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr-eng tesseract-ocr libgomp1 && rm -rf /var/lib/apt/lists/*
COPY backend/requirements.txt .
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.16.0 && pip install --no-cache-dir -r requirements.txt
COPY backend backend
RUN useradd -m vectorx && mkdir /data && chown vectorx /data
USER vectorx
ENV DB_PATH=/data/vectorx.db HF_HOME=/data/huggingface
CMD ["python","-m","uvicorn","backend.main:app","--host","0.0.0.0","--port","8000"]
