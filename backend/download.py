"""Fetch the two pinned MiniLM runtime artifacts during the hosted image build."""

from pathlib import Path
import urllib.request
import hashlib


def download():
    fetch(
        "https://huggingface.co/Xenova/paraphrase-MiniLM-L3-v2/resolve/4b544e74dfc3256b2b56849ea5d7064fee1ac846/",
        "minilm/l3",
        {
            "tokenizer.json": "2fc687b11de0bc1b3d8348f92e3b49ef1089a621506c7661fbf3248fcd54947e",
            "onnx/model_quantized.onnx": "b190f50dd46296b9895ae8f274c3455762d08610f8788f4a9bd15019f4f7160c",
        },
    )
    base = "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/"
    fetch(
        base,
        "minilm",
        {
            "tokenizer.json": "da0e79933b9ed51798a3ae27893d3c5fa4a201126cef75586296df9b4d2c62a0",
            "onnx/model_quantized.onnx": "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1",
        },
    )


def fetch(base, root, files):
    for file, digest in files.items():
        path = Path(root) / file
        path.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(base + file, timeout=90) as response:
            data = response.read()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError("Unexpected model digest")
        path.write_bytes(data)


if __name__ == "__main__":
    download()
