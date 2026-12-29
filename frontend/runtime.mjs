import { cp, mkdir, copyFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const root = "public/runtime";
await mkdir(root + "/minilm/onnx", { recursive: true });
await copyFile(
  "node_modules/@huggingface/transformers/dist/transformers.min.js",
  root + "/transformers.js",
);
for (const ext of ["mjs", "wasm"]) {
  const name = "ort-wasm-simd-threaded.asyncify." + ext;
  await copyFile(
    "node_modules/onnxruntime-web/dist/" + name,
    root + "/" + name,
  );
}
await copyFile(
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  root + "/pdf.worker.mjs",
);
for (const dir of ["standard_fonts", "wasm", "cmaps"]) {
  await cp("node_modules/pdfjs-dist/" + dir, root + "/" + dir, {
    recursive: true,
  });
}
if (process.env.VERCEL !== "1") process.exit(0);
const base =
  "https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/";
await Promise.all(
  [
    "config.json",
    "tokenizer.json",
    "tokenizer_config.json",
    "onnx/model_quantized.onnx",
  ].map(async (name) => {
    const path = root + "/minilm/" + name;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const r = await fetch(base + name, {
          signal: AbortSignal.timeout(90000),
        });
        if (!r.ok) throw Error(name + " " + r.status);
        const bytes = Buffer.from(await r.arrayBuffer());
        if (
          name.endsWith(".onnx") &&
          createHash("sha256").update(bytes).digest("hex") !==
            "afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1"
        )
          throw Error("Unexpected model digest");
        await writeFile(path, bytes);
        return;
      } catch (error) {
        if (attempt === 3) throw error;
      }
    }
  }),
);
