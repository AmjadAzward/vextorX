FROM python:3.12-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu -r requirements.txt
COPY backend backend
RUN useradd -m vectorx && mkdir /data && chown vectorx /data
USER vectorx
ENV DB_PATH=/data/vectorx.db HF_HOME=/data/huggingface
CMD ["python","-m","uvicorn","backend.main:app","--host","0.0.0.0","--port","8000"]
