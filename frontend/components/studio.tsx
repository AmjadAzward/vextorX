import { Passage } from "./passages";
import { evidence } from "./evidence";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Images, MessagesSquare, Sparkles } from "lucide-react";
import Link from "next/link";
import { request, Row } from "./common";
import { Button } from "./ui/button";

const isGallery = (c: Row) =>
  c.model === "manual" &&
  c.dimension === 512 &&
  c.metadata.encoder === "clip-b32";
export function Studio({ list }: { list: Row[] }) {
  const [images, mode] = useState(false);
  const [id, select] = useState(0);
  const choices = list.filter((c) =>
    images ? isGallery(c) : c.model !== "manual",
  );
  const c = choices.find((row) => row.id === id) || choices[0];
  return (
    <>
      <div className="actions studio-tabs">
        <button aria-pressed={!images} onClick={() => mode(false)}>
          <MessagesSquare />
          Ask documents
        </button>
        <button aria-pressed={images} onClick={() => mode(true)}>
          <Images />
          Image search
        </button>
      </div>
      {choices.length > 0 && (
        <label>
          Collection
          <select value={c.id} onChange={(e) => select(Number(e.target.value))}>
            {choices.map((row) => (
              <option value={row.id} key={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <Session key={String(images) + c?.id} {...{ c, images, select }} />
    </>
  );
}
function Session({
  c,
  images,
  select,
}: {
  c?: Row;
  images: boolean;
  select: (id: number) => void;
}) {
  const cache = useQueryClient();
  const worker = useRef<Worker | null>(null);
  const [history, show] = useState<Row[]>([]);
  const [query, type] = useState("");
  const [status, update] = useState("");
  const [error, fail] = useState("");
  useEffect(() => () => worker.current?.terminate(), []);
  function compute(data: Row): Promise<any> {
    const w = (worker.current ??= new Worker("/studio-worker.js", {
      type: "module",
    }));
    return new Promise((resolve, reject) => {
      w.onmessage = ({ data }) => {
        if (data.progress) {
          update(data.progress);
          return;
        }
        data.error ? reject(Error(data.error)) : resolve(data.value);
      };
      w.onerror = () => {
        w.terminate();
        worker.current = null;
        reject(Error("Could not start the browser model."));
      };
      w.postMessage(data);
    });
  }
  async function run(task: () => Promise<void>) {
    fail("");
    update("Working…");
    try {
      await task();
    } catch (e) {
      fail(String(e));
    } finally {
      update("");
    }
  }
  async function index(files: File[]) {
    if (!c || !files.length) return;
    if (
      files.length > 12 ||
      files.some(
        (f) =>
          f.size > 5 * 1024 * 1024 || !/^image\/(png|jpeg|webp)$/.test(f.type),
      )
    )
      throw Error("Choose up to 12 PNG, JPEG or WebP images under 5 MiB each.");
    const records = [];
    for (const file of files) {
      update(
        "Encoding " +
          file.name +
          " · " +
          (records.length + 1) +
          " / " +
          files.length,
      );
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      const scale = Math.min(160 / Math.max(bitmap.width, bitmap.height), 1);
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas
        .getContext("2d")!
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      records.push({
        vector: await compute({ input: file }),
        model: "manual",
        metadata: {
          name: file.name,
          preview: canvas.toDataURL("image/jpeg", 0.72),
        },
      });
    }
    await request("collections/" + c.id + "/vectors", "POST", records);
    await cache.invalidateQueries();
  }
  async function ask() {
    if (!c || !query.trim()) return;
    update(
      images ? "Encoding your description…" : "Finding supporting passages…",
    );
    const { results } = await request("search", "POST", {
      collection_id: c.id,
      k: images ? 8 : 3,
      ...(images
        ? { vector: await compute({ input: query }) }
        : { query, algorithm: "hybrid" }),
    });
    const sources = images ? results : results.filter((r: Row) => r.content);
    const turn = { query, sources, answer: "" };
    show((old) => [turn, ...old].slice(0, 10));
    type("");
    if (!images && sources.length) {
      update("Drafting an answer on this device…");
      const excerpts = sources.map((r: Row) => r.content.slice(0, 350));
      let draft = "";
      try {
        draft = await compute({
          prompt:
            "Answer the question using the context. Context: " +
            excerpts.join(" ") +
            " Question: " +
            query,
        });
      } finally {
        show((old) => [
          { ...turn, ...evidence(draft, excerpts) },
          ...old.slice(1),
        ]);
      }
    }
  }
  return (
    <fieldset disabled={!!status}>
      <section className="studio-intro">
        <small>
          {images ? "CLIP  /  512 dimensions" : "BM25 + MiniLM  /  FLAN-T5"}
        </small>
        <h2>
          {images
            ? "Find a photo with a phrase"
            : "Ask a question. Check the sources."}
        </h2>
        <p>
          {images
            ? "Your browser sends a thumbnail, filename and embedding to the selected gallery. Original files stay on this device."
            : "Hybrid search finds three passages. A small browser model drafts a short answer from excerpts. Check it against the sources. Each question runs independently."}
        </p>
        <p>
          First use downloads{" "}
          {images ? "CLIP (about 150 MB)" : "FLAN-T5 Small (about 90 MB)"} from
          Hugging Face.
        </p>
        {images && (
          <button
            onClick={() =>
              run(async () => {
                const name = prompt(
                  "Name your gallery",
                  "Photo library",
                )?.trim();
                if (!name) return;
                const row = await request("collections", "POST", {
                  name,
                  model: "manual",
                  metric: "cosine",
                  dimension: 512,
                  metadata: { encoder: "clip-b32" },
                });
                select(row.id);
                await cache.invalidateQueries();
              })
            }
          >
            Create gallery
          </button>
        )}
      </section>
      {c && images && (
        <label className="drop">
          Add images · {c.count} indexed
          <input
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = "";
              run(() => index(files));
            }}
          />
        </label>
      )}
      {!images && (!c || !c.count) && (
        <Link
          href={c ? "/documents" : "/collections"}
          onClick={() => {
            if (c) sessionStorage.setItem("collection", String(c.id));
          }}
        >
          {c ? "Upload your first document" : "Create a text collection"} →
        </Link>
      )}
      {c && c.count > 0 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run(ask);
          }}
        >
          <label>
            {images ? "Describe a photo" : "Question"}
            <input
              required
              maxLength={240}
              placeholder={
                images
                  ? "A sunset by the sea"
                  : "What does the report recommend?"
              }
              value={query}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <Button>
            <Sparkles />
            {images ? "Find images" : "Ask documents"}
          </Button>
        </form>
      )}
      {status && <p aria-live="polite">{status}</p>}
      {error && <p role="alert">{error}</p>}
      {history.map((turn, i) => (
        <article key={i}>
          <strong>{turn.query}</strong>
          {!turn.sources.length && <p>No matching sources found.</p>}
          {turn.answer && (
            <>
              <p>
                <small>
                  {turn.kind} [{turn.source}]
                </small>
              </p>
              <h2>{turn.answer}</h2>
            </>
          )}
          <div className={images ? "studio-grid" : ""}>
            {turn.sources.map((r: Row, j: number) =>
              images ? (
                <figure key={r.id}>
                  {/^data:image\/jpeg;base64,/.test(r.metadata.preview) && (
                    <img alt={r.metadata.name} src={r.metadata.preview} />
                  )}
                  <figcaption>
                    {r.metadata.name} · {r.score.toFixed(3)}
                  </figcaption>
                </figure>
              ) : (
                <details key={r.id} open={j === (turn.source || 1) - 1}>
                  <summary>
                    [{j + 1}] {r.source} · passage {r.position + 1}
                  </summary>
                  <Passage
                    row={r}
                    query={turn.query}
                    answer={j === turn.source - 1 ? turn.answer : ""}
                  />
                </details>
              ),
            )}
          </div>
        </article>
      ))}
    </fieldset>
  );
}
