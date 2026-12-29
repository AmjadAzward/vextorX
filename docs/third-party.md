# Third-party notices

The MIT license in this repository applies to original VectorX code and sample documents. Retain upstream licenses when redistributing dependencies. The following groups summarize key dependencies. Use the package metadata and bundled license texts for exact terms.

| Component | License family |
| --- | --- |
| FastAPI, SQLAlchemy, Pydantic, pytest, python-docx | MIT |
| NumPy, PyTorch, Uvicorn, pypdf | BSD |
| Sentence Transformers, Transformers, all-MiniLM-L6-v2 | Apache 2.0 |
| React, Next.js, Tailwind CSS, shadcn/ui patterns, Radix, Recharts, TanStack Query, Motion | MIT |
| Lucide | ISC with MIT portions |
| Geist and JetBrains Mono fonts | SIL Open Font License |
| TypeScript, Playwright | Apache 2.0 |

Mojo is installed separately. Review the license supplied with the exact Modular toolchain before redistribution. No compiler, model weights or compiled kernel is checked in. Review frontend transitive dependencies with `cd frontend && npm sbom --sbom-format cyclonedx` and inspect Python metadata with `uv pip show PACKAGE`.

The browser demo uses Transformers.js (Apache 2.0), ONNX Runtime Web (MIT) and the [Xenova MiniLM conversion](https://huggingface.co/Xenova/all-MiniLM-L6-v2) of all-MiniLM-L6-v2 (Apache 2.0). The deployment downloads the quantized model at build time.

The hosted encoder also uses the [MiniLM L3 conversion](https://huggingface.co/Xenova/paraphrase-MiniLM-L3-v2). USearch and NumKong use Apache 2.0. The browser's umap-js and @keckelt/tsne packages use MIT. Tesseract uses Apache 2.0. The pypdfium2 distribution includes Apache 2.0, BSD and bundled dependency notices. Keep these notices with redistributed binaries.

Studio optionally downloads [FLAN-T5 Small](https://huggingface.co/Xenova/flan-t5-small) and [CLIP ViT-B/32](https://huggingface.co/Xenova/clip-vit-base-patch32) ONNX model files from Hugging Face at runtime. The worker specifies the revisions. Review the upstream model cards and terms before deploying or redistributing these models.

PDF previews use Mozilla PDF.js (pdfjs-dist, Apache 2.0). The build copies its worker, fonts, character maps and WebAssembly resources into the frontend runtime.
