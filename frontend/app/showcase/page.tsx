"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Layers, Search, ArrowUpRight } from "lucide-react";
import { Graph } from "../../components/graph";
import { Explained } from "../../components/insights";
import type { Row } from "../../components/common";
import { Button } from "../../components/ui/button";

const questions = [
  "How long can the station run without sunlight?",
  "What happened to camera RC-07?",
  "How many turtle nests were counted in July?",
  "When is the harbour quietest?",
];
async function load(query?: string) {
  const res = await fetch(
    "/api/showcase",
    query
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query }),
        }
      : {},
  );
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Please try again.");
  return data;
}
export default function Showcase() {
  const [rows, setRows] = useState<Row[]>([]);
  const [query, setQuery] = useState(questions[0]);
  const [report, show] = useState<Row>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  useEffect(() => {
    load()
      .then(setRows)
      .catch((e) => fail(String(e)));
  }, []);
  async function search(q: string) {
    if (!q.trim() || busy) return;
    setQuery(q);
    wait(true);
    fail("");
    show(undefined);
    try {
      show({ ...(await load(q)), input: q, distance: "cosine" });
    } catch (e) {
      fail(String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="app">
      <header>
        <Link className="brand" href="/">
          <Layers />
          VectorX
        </Link>
        <Link className="push" href="/dashboard">
          My workspace <ArrowUpRight style={{ display: "inline" }} />
        </Link>
      </header>
      <main style={{ maxWidth: 1060 }}>
        <section className="studio-intro">
          <small>LIVE COLLECTION · READ ONLY</small>
          <h1>Luma Island field notes</h1>
          <p>
            Search a fictional research station’s reports on sea turtles, solar
            power and reef surveys. Try a question or write your own.
          </p>
          <small>
            {rows.length
              ? rows.length +
                " documents · " +
                rows[0].vector.length +
                " dimensions · Hybrid search"
              : "Loading field notes…"}
          </small>
        </section>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            search(query);
          }}
        >
          <fieldset disabled={busy}>
            <label>
              Search the collection
              <input
                value={query}
                maxLength={200}
                required
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <Button>
              <Search />
              {busy ? "Searching…" : "Search field notes"}
            </Button>
            <div className="actions">
              {questions.map((q) => (
                <button
                  style={{
                    whiteSpace: "normal",
                    height: "auto",
                    textAlign: "left",
                  }}
                  key={q}
                  type="button"
                  onClick={() => search(q)}
                >
                  {q}
                </button>
              ))}
            </div>
          </fieldset>
        </form>
        {error && <p role="alert">{error}</p>}
        {report && (
          <section aria-live="polite">
            <h2>Top matches · {report.ms.toFixed(1)} ms</h2>
            {report.results.map((r: Row, i: number) => (
              <article key={r.id}>
                <strong>
                  #{i + 1} {r.source}
                </strong>
                <code>RRF {r.score.toFixed(5)}</code>
                <Explained hit={r} result={report} />
              </article>
            ))}
          </section>
        )}
        {rows.length > 0 && (
          <>
            <Graph collection={{ count: rows.length }} sample={rows} />
            <h2>Browse all reports</h2>
            {rows.map((r) => (
              <details key={r.id}>
                <summary>{r.source}</summary>
                <p>{r.content}</p>
              </details>
            ))}
          </>
        )}
      </main>
    </div>
  );
}
