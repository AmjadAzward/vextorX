import {
  env,
  pipeline,
  AutoProcessor,
  AutoTokenizer,
  CLIPTextModelWithProjection,
  CLIPVisionModelWithProjection,
  RawImage,
} from "./runtime/transformers.js";
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.wasmPaths = new URL(
  "./runtime/",
  self.location.href,
).href;
const clip = "Xenova/clip-vit-base-patch32";
const options = {
  progress_callback: ({ status, progress, file }) => {
    if (status === "progress" && Number.isFinite(progress))
      self.postMessage({
        progress: "Downloading " + file + " · " + Math.round(progress) + "%",
      });
    if (status === "ready")
      self.postMessage({ progress: "Running model on this device…" });
  },
  device: "wasm",
  dtype: "q8",
  revision: "6b7c523703ae26e39be4b03774966f8571c7f523",
};
let tokenizer, processor, vision, language, generate;
async function encode(input) {
  if (typeof input === "string") {
    tokenizer ??= await AutoTokenizer.from_pretrained(clip, options);
    language ??= await CLIPTextModelWithProjection.from_pretrained(
      clip,
      options,
    );
    return (
      await language(tokenizer(input, { truncation: true, max_length: 77 }))
    ).text_embeds;
  }
  processor ??= await AutoProcessor.from_pretrained(clip, options);
  vision ??= await CLIPVisionModelWithProjection.from_pretrained(clip, options);
  return (await vision(await processor(await RawImage.fromBlob(input))))
    .image_embeds;
}
self.onmessage = async ({ data }) => {
  try {
    if (data.prompt) {
      generate ??= await pipeline(
        "text2text-generation",
        "Xenova/flan-t5-small",
        { ...options, revision: "311454e83bc784267fd7eef5940ee854144abbec" },
      );
      const [out] = await generate(data.prompt, {
        max_new_tokens: 40,
        no_repeat_ngram_size: 3,
        do_sample: false,
      });
      self.postMessage({ value: out.generated_text });
    } else {
      const embedding = await encode(data.input);
      self.postMessage({ value: embedding.normalize(2, -1).tolist()[0] });
    }
  } catch (error) {
    self.postMessage({ error: String(error) });
  }
};
