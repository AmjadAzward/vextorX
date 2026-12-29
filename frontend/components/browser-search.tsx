"use client";
import { useState, useEffect, useRef } from "react";
import { Layers, Search, Plus, Trash2, Sun, Moon } from "lucide-react";
import { Button } from "./ui/button";
const samples = [
  {
    title: "Python generators",
    text: "Python generators yield one value at a time. Iterating a generator lets a program process a large file without keeping every line in memory.",
  },
  {
    title: "Storage hardware",
    text: "Solid state drives store bits in flash cells. With no mechanical seek arm, reading scattered small files can be far faster than on a spinning disk.",
  },
  {
    title: "Semantic retrieval",
    text: "Semantic retrieval embeds sentences into vectors. Closely related meanings can appear nearby even when sentences use entirely different words.",
  },
  {
    title: "Data warehouses",
    text: "A data warehouse organizes historical records for analytical queries. Partitioning tables by event date allows reports to skip unrelated days.",
  },
];
type Match = { index: number; score: number };
export default function BrowserSearch() {
  const [query, setQuery] = useState(
    "How can I process a large file in Python one line at a time?",
  );
  const [docs, setDocs] = useState(samples);
  const [busy, status] = useState(""),
    [error, fail] = useState(""),
    [light, theme] = useState(false);
  const [report, show] = useState<{ results: Match[]; ms: number }>();
  const [draft, write] = useState("");
  const worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  function search() {
    if (!worker.current) {
      const w = (worker.current = new Worker("/search-worker.js", {
        type: "module",
      }));
      w.onmessage = ({ data }) => {
        status(data.status || "");
        if (data.error) {
          fail(data.error);
          w.terminate();
          worker.current = null;
        }
        if (data.results) show(data);
      };
      w.onerror = () => {
        status("");
        fail(
          "The model could not start. Reload and try again in a browser with WebAssembly enabled.",
        );
        w.terminate();
        worker.current = null;
      };
    }
    fail("");
    show(undefined);
    status("Loading MiniLM…");
    worker.current.postMessage({ query, documents: docs.map((d) => d.text) });
  }
  return (
    <div className={"app " + (light ? "light" : "")}>
      <header>
        <a className="brand" href="/">
          <Layers />
          VectorX
        </a>
        <a href="#how">How it works</a>
        <button aria-label="Toggle theme" onClick={() => theme(!light)}>
          {light ? <Moon /> : <Sun />}
        </button>
      </header>
      <main className="landing" style={{ maxWidth: 1050 }}>
        <section className="hero" style={{ padding: "32px 0 8px" }}>
          <small>VECTOR SEARCH • BROWSER DEMO</small>
          <h1 style={{ fontSize: "clamp(36px,5vw,60px)" }}>
            Search by <em>meaning.</em>
          </h1>
          <p>
            Ask a question to rank the sample passages, or add your own text.
            Search runs on your device.
          </p>
        </section>
        <fieldset disabled={!!busy}>
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              search();
            }}
          >
            <label>
              Search query
              <input
                required
                maxLength={512}
                value={query}
                onChange={(ev) => {
                  setQuery(ev.target.value);
                  show(undefined);
                }}
              />
            </label>
            <div className="actions">
              <Button disabled={!query.trim() || !docs.length}>
                <Search />
                {busy || "Run search"}
              </Button>
              <span>MiniLM · 384 dimensions · cosine similarity</span>
            </div>
            <p>
              First search downloads about 50 MB of model and runtime files.
            </p>
            {error && <p role="alert">{error}</p>}
          </form>
          {docs.length < 20 && (
            <details>
              <summary>Add a passage</summary>
              <label>
                Text for this session
                <textarea
                  maxLength={1000}
                  value={draft}
                  onChange={(ev) => write(ev.target.value)}
                />
              </label>
              <Button
                disabled={!draft.trim()}
                onClick={() => {
                  setDocs([
                    ...docs,
                    { title: draft.trim().slice(0, 45), text: draft.trim() },
                  ]);
                  write("");
                  show(undefined);
                }}
              >
                <Plus />
                Add passage
              </Button>
            </details>
          )}
          <div className="actions">
            <h2>
              {report ? "Ranked results" : "Passages"} · {docs.length}
            </h2>
            {report && <small>{report.ms.toFixed(1)} ms</small>}
            <button
              className="push"
              onClick={() => {
                show(undefined);
                setDocs(samples);
              }}
            >
              Reset samples
            </button>
          </div>
          {(
            report?.results ?? docs.map((_, index) => ({ index, score: 0 }))
          ).map(({ index, score }, i) => (
            <article key={index}>
              <strong>
                {report && "#" + (i + 1) + " · "}
                {docs[index].title}
              </strong>
              {report && <code>Cosine {score.toFixed(4)}</code>}
              <p>{docs[index].text}</p>
              <button
                aria-label={"Remove " + docs[index].title}
                onClick={() => {
                  setDocs(docs.filter((_, j) => j !== index));
                  show(undefined);
                }}
              >
                <Trash2 />
                Remove
              </button>
            </article>
          ))}
        </fieldset>
        <section id="how">
          <h2>How it works</h2>
          <p>
            VectorX converts your query and each passage into a normalized
            vector with MiniLM. Higher cosine scores indicate closer matches.
            The timer includes encoding and ranking, excluding model loading.
          </p>
          <p>
            Passages are cleared when you reload. The full self-hosted console
            adds document ingestion, persistent collections and Python, NumPy
            and Mojo benchmarks.
          </p>
          <a href="https://huggingface.co/Xenova/all-MiniLM-L6-v2">
            MiniLM model · Apache 2.0 ↗
          </a>
        </section>
      </main>
    </div>
  );
}
