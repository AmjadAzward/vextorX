"""Quantized MiniLM inference on CPU for memory-constrained hosts."""

from pathlib import Path

import numpy as np


class MiniLM:
    def __init__(self, directory: str, max_length=256):
        from tokenizers import Tokenizer
        import onnxruntime as ort

        root = Path(directory)
        self.tokenizer = Tokenizer.from_file(str(root / "tokenizer.json"))
        self.tokenizer.enable_padding()
        self.tokenizer.enable_truncation(max_length=max_length)
        options = ort.SessionOptions()
        options.intra_op_num_threads = 1
        options.inter_op_num_threads = 1
        options.enable_cpu_mem_arena = False
        self.model = ort.InferenceSession(
            str(root / "onnx/model_quantized.onnx"),
            sess_options=options,
            providers=["CPUExecutionProvider"],
        )

    def encode(self, texts):
        output = []
        for offset in range(0, len(texts), 4):
            batch = self.tokenizer.encode_batch(texts[offset : offset + 4])
            ids = np.asarray([item.ids for item in batch], dtype=np.int64)
            mask = np.asarray([item.attention_mask for item in batch], dtype=np.int64)
            hidden = self.model.run(
                None,
                dict(
                    input_ids=ids,
                    attention_mask=mask,
                    token_type_ids=np.zeros_like(ids),
                ),
            )[0]
            # Mean pooling followed by L2 normalization cancels the length factor.
            pooled = (hidden * mask[:, :, None].astype(np.float32)).sum(axis=1)
            output.append(
                pooled
                / np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-12)
            )
        return np.concatenate(output)
