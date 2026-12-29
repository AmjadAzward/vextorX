"""Fetch the two pinned MiniLM runtime artifacts during the hosted image build."""

from pathlib import Path
import urllib.request
import hashlib


def download():
    base = "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/"
    for file, digest in {
        "tokenizer.json": "da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0",
        "onnx/model_quantized.onnx": "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
    }.items():
        path = Path("minilm") / file
        path.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(base + file, timeout=90) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError("Unexpected model digest")
        path.write_bytes(data)


if __name__ == "__main__":
    download()
