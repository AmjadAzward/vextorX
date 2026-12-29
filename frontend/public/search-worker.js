import { env, pipeline } from "./runtime/transformers.js";
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = "/runtime/";
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL(
  "./runtime/",
  self.location.href,
).href;
let encoder;
self.onmessage = async ({ data: { query, documents } }) => {
  try {
    encoder ??= await pipeline("feature-extraction", "minilm", {
      dtype: "q8",
      device: "wasm",
    });
    self.postMessage({ status: "Encoding passages…" });
    const start = performance.now();
    const embeddings = await encoder([query, ...documents], {
      pooling: "mean",
      normalize: true,
    });
    const [q, ...rows] = embeddings.tolist();
    const results = rows
      .map((row, index) => ({
        index,
        score: row.reduce((sum, x, j) => sum + x * q[j], 0),
      }))
      .sort((a, b) => b.score - a.score);
    self.postMessage({ results, ms: performance.now() - start });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
