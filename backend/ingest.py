import csv
import io
import json
import os
import re
import zipfile
from threading import Lock

from .engine import array

models = os.getenv("MODELS", "sentence-transformers/all-MiniLM-L6-v2").split(",")
loaded = {}
lock = Lock()


def embed(texts, model):
    if model not in models:
        raise ValueError("Model not configured")
    with lock:
        if directory := os.environ.get("MINILM_ONNX"):
            if model != "sentence-transformers/all-MiniLM-L6-v2":
                raise ValueError("This host serves MiniLM only")
            if model not in loaded:
                from .compact import MiniLM

                loaded[model] = MiniLM(directory)
            return array(loaded[model].encode(texts), 2)
        if model not in loaded:
            from sentence_transformers import SentenceTransformer

            try:
                loaded[model] = SentenceTransformer(
                    model, device="cpu", trust_remote_code=False
                )
            except Exception as exc:
                raise RuntimeError(
                    "Model unavailable. Check download and cache."
                ) from exc
        return array(
            loaded[model].encode(
                texts, normalize_embeddings=True, show_progress_bar=False
            ),
            2,
        )


def extract(name, data):
    ext = name.rsplit(".", 1)[-1].lower()
    try:
        if ext == "pdf" and data.startswith(b"%PDF"):
            from pypdf import PdfReader

            pdf = PdfReader(io.BytesIO(data), strict=True)
            if len(pdf.pages) > 100:
                raise ValueError()
            content = "\n".join(page.extract_text() for page in pdf.pages)
        elif ext == "docx":
            from docx import Document

            with zipfile.ZipFile(io.BytesIO(data)) as z:
                if sum(f.file_size for f in z.infolist()) > 16000000:
                    raise ValueError()
            doc = Document(io.BytesIO(data))
            content = "\n".join(
                [p.text for p in doc.paragraphs]
                + [c.text for t in doc.tables for r in t.rows for c in r.cells]
            )
        elif ext in ("md", "txt", "csv", "json"):
            content = data.decode("utf-8-sig")
            if "\0" in content:
                raise ValueError()
            if ext == "json":
                content = json.dumps(json.loads(content), ensure_ascii=False)
            if ext == "csv":
                content = "\n".join(
                    " | ".join(row)
                    for row in csv.reader(io.StringIO(content), strict=True)
                )
        else:
            raise ValueError()
    except Exception as exc:
        raise ValueError(
            "Invalid or unsupported file. Use PDF, DOCX or UTF-8 TXT, MD, CSV, JSON."
        ) from exc
    content = re.sub(r"\s+", " ", content).strip()
    if not content:
        raise ValueError("No extractable text. Scanned PDFs require OCR first.")
    return content


def chunks(content, size, overlap):
    if overlap >= size:
        raise ValueError("Overlap must be smaller than chunk size")
    result = []
    for i in range(0, len(content), size - overlap):
        result.append(content[i : i + size])
        if len(result) > 512:
            raise ValueError("Over 512 chunks. Increase chunk size or split file.")
        if i + size >= len(content):
            break
    return result


def parse(name, data):
    import subprocess, sys

    ext = name.rsplit(".", 1)[-1].lower()
    if ext not in ("pdf", "docx"):
        return extract(name, data)
    try:
        result = subprocess.run(
            [sys.executable, "-m", "backend.parser", ext],
            input=data,
            timeout=20,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            env={"OPENBLAS_NUM_THREADS": "1"},
        )
    except subprocess.TimeoutExpired as exc:
        raise ValueError("Extraction timed out") from exc
    if result.returncode:
        raise ValueError(result.stdout.decode() or "Extraction failed")
    return result.stdout.decode()
