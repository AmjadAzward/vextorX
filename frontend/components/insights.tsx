import { useState } from "react";
import { Fields, request, Row, save, Table } from "./common";
import { Passage } from "./passages";
import { Button } from "./ui/button";
export function Explained({ hit: r, result }: { hit: Row; result: Row }) {
  const hybrid = result.algorithm === "hybrid";
  const descending = ["cosine", "dot"].includes(result.metric);
  const rank = (value: number) => (value ? "1 / (60 + " + value + ")" : "0");
  return (
    <>
      <Passage row={r} query={result.input} />
      <details>
        <summary>Why this result?</summary>
        {hybrid ? (
          <>
            <p>
              Semantic rank {r.dense_rank || "outside shortlist"} · BM25 rank{" "}
              {r.lexical_rank || "outside shortlist"}
            </p>
            <code>
              {rank(r.dense_rank)} + {rank(r.lexical_rank)} ={" "}
              {r.score.toFixed(6)}
            </code>
            <p>
              Both rankings contribute equally. A missing rank contributes zero.
              Higher combined scores rank first.
            </p>
            {r.dense_score != null && (
              <p>
                {result.distance} score {r.dense_score.toFixed(6)}
              </p>
            )}
            {r.bm25 != null && <p>BM25 relevance {r.bm25.toPrecision(5)}</p>}
          </>
        ) : (
          <>
            <p>
              {
                (
                  {
                    cosine: "Cosine compares vector direction.",
                    dot: "The dot product depends on direction and magnitude.",
                    euclidean:
                      "Euclidean distance measures straight-line separation.",
                    manhattan:
                      "Manhattan distance sums absolute coordinate differences.",
                  } as Row
                )[result.metric]
              }{" "}
              {descending ? "Higher" : "Lower"} scores rank first.
            </p>
            <p>
              {result.algorithm === "hnsw"
                ? "HNSW shortlisted approximate neighbors. The selected metric reranked those candidates."
                : "Exact search scored every eligible vector."}{" "}
              {result.cutoff !== "" &&
                "Threshold " + result.cutoff + " applied."}
            </p>
          </>
        )}
        {result.input && (
          <p>
            Highlights show literal word matches. Vector similarity can find
            passages with different wording.
          </p>
        )}
        <pre>{JSON.stringify(r.metadata, null, 2)}</pre>
      </details>
    </>
  );
}
export function Compare() {
  const [config, set] = useState({
    count: 1000,
    dimension: 128,
    k: 10,
    queries: 16,
    seed: 42,
  });
  const [report, show] = useState<Row>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  return (
    <details>
      <summary>Retrieval quality · Exact vs HNSW</summary>
      <p>
        Measure how many exact top K neighbors HNSW recovers. Both methods use
        the same synthetic float32 vectors, cosine scoring and one warm-up
        query.
      </p>
      <form
        onSubmit={async (ev) => {
          ev.preventDefault();
          wait(true);
          fail("");
          show(undefined);
          try {
            show(await request("benchmarks/recall", "POST", config));
          } catch (e) {
            fail(String(e));
          } finally {
            wait(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <Fields
            values={config}
            set={(x) => {
              set(x);
              show(undefined);
            }}
          />
          <Button>{busy ? "Measuring…" : "Measure recall"}</Button>
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
      {report && (
        <>
          <h2>
            {(report.summary[1].recall * 100).toFixed(1)}% recall at{" "}
            {report.config.k}
          </h2>
          <p>
            Index build took {report.build_ms.toFixed(2)} ms. Query timings
            exclude indexing, network and document processing.
          </p>
          <Table rows={report.summary} />
          <p>
            NumPy {report.numpy} · USearch {report.usearch} · Data{" "}
            {report.sha256.slice(0, 12)}
          </p>
          <button
            type="button"
            onClick={() =>
              save("recall-" + report.config.seed + ".json", report)
            }
          >
            Export reproducible run
          </button>
        </>
      )}
    </details>
  );
}
