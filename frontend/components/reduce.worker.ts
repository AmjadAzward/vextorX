import { UMAP } from "umap-js";
import { TSNE } from "@keckelt/tsne";

self.onmessage = ({
  data: { method, dimensions, features },
}: MessageEvent<{
  method: string;
  dimensions: number;
  features: number[][];
}>) => {
  try {
    const n = features.length;
    if (n < 5)
      throw Error(
        "Use at least five points for this projection, or select PCA.",
      );
    let coords: number[][];
    if (method === "UMAP") {
      const reducer = new UMAP({
        nComponents: dimensions,
        nNeighbors: Math.min(15, n - 1),
        nEpochs: 200,
      });
      coords = reducer.fit(features);
    } else {
      const reducer = new TSNE({
        dim: dimensions,
        perplexity: Math.min(30, Math.max(2, Math.floor((n - 1) / 3))),
      });
      reducer.initDataRaw(features);
      for (let i = 0; i < 350; i++) reducer.step();
      coords = reducer.getSolution();
    }
    if (coords.some((p) => !p.every(Number.isFinite)))
      throw Error("Degenerate projection. Try PCA.");
    self.postMessage({ coords });
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
