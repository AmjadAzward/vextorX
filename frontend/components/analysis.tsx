import { useState } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  api,
  Fields,
  Json,
  metrics,
  request,
  Row,
  save,
  Table,
  useData,
} from "./common";
import { Button } from "./ui/button";

function Chart({ rows, field, label, bars = false }: Row) {
  return (
    <article>
      <h3>{label}</h3>
      {!rows?.length ? (
        <p>No measurements yet.</p>
      ) : (
        <ResponsiveContainer width="100%" height={180}>
          {bars ? (
            <BarChart layout="vertical" data={rows}>
              <XAxis type="number" />
              <YAxis type="category" dataKey="engine" />
              <Tooltip />
              <Bar dataKey={field} fill="#8b5cf6" radius={5} />
            </BarChart>
          ) : (
            <LineChart data={rows}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis
                dataKey="created"
                tickFormatter={(v) => new Date(v).toLocaleTimeString()}
                minTickGap={60}
              />
              <YAxis width={50} />
              <Tooltip />
              <Line
                type="linear"
                stroke="#8b5cf6"
                strokeWidth={2}
                dataKey={field}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      )}
    </article>
  );
}
export function Overview() {
  const stats = useData("stats"),
    sys = useData("system"),
    docs = useData("documents?limit=5"),
    activity = useData("activity"),
    collections = useData("collections"),
    runs = useData("benchmarks?limit=1");
  const s = stats.data;
  const error = [stats, sys, docs, activity, collections, runs].find(
    (x) => x.error,
  )?.error;
  if (error)
    return (
      <p role="alert">
        {error.message} · <Link href="/settings">Connection settings</Link>
      </p>
    );
  if (!s) return <div className="skeleton" />;
  const recent = s.recent.slice().reverse();
  return (
    <>
      <div className="actions">
        <Link href="/search">Run search →</Link>
        <Link href="/documents">Upload documents</Link>
        <Link href="/benchmarks">Compare engines</Link>
      </div>
      <div className="grid kpis">
        {Object.entries({
          vectors: s.vectors,
          collections: s.collections,
          documents: s.documents,
          searches: s.searches,
          "Mean latency":
            s.latency == null ? "—" : s.latency.toFixed(2) + " ms",
          "Queries / min": s.rpm,
          engine: sys.data?.active,
          "API status": sys.data ? "Online" : "Checking",
        }).map(([k, v]) => (
          <article key={k}>
            {k}
            <b>{String(v ?? "—")}</b>
          </article>
        ))}
      </div>
      <p>
        Available · {sys.data?.available.join(" / ")} · Mojo{" "}
        {sys.data?.mojo === "verified" ? "verified" : "unavailable"}
      </p>
      <div className="grid">
        <Chart rows={recent} field="ms" label="Search latency · ms" />
        <Chart
          rows={activity.data?.slice().reverse()}
          field="total"
          label="Indexed vectors"
        />
        <Chart
          rows={runs.data?.[0]?.results}
          field="mean_ms"
          label="Latest benchmark · ms"
          bars
        />
        <article>
          <h3>Collections</h3>
          <Table
            rows={collections.data?.map((c: Row) => ({
              name: <Link href={"/collections/" + c.id}>{c.name}</Link>,
              vectors: c.count,
            }))}
          />
        </article>
        <article>
          <h3>Recent searches</h3>
          <Table
            rows={s.recent
              .slice(0, 5)
              .map(({ engine, hits, ms, created }: Row) => ({
                engine,
                hits,
                ms,
                time: new Date(created).toLocaleTimeString(),
              }))}
          />
        </article>
        <article>
          <h3>Recent uploads</h3>
          <Table
            rows={docs.data?.map(({ name, chunks }: Row) => ({ name, chunks }))}
          />
        </article>
      </div>
    </>
  );
}
export function Lab({ sys, run, remove }: Row) {
  const [config, set] = useState({
    count: 1000,
    dimension: 384,
    metric: "cosine",
    iterations: 5,
    batch: 1,
    seed: 42,
    warmup: 1,
  });
  const [enabled, choose] = useState<string[]>(sys.available),
    [id, select] = useState(0);
  const history = useData("benchmarks");
  const rows = history.data || [],
    selected = rows.find((r: Row) => r.id === id) || rows[0];
  return (
    <>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          run(async () => {
            const r = await request("benchmarks", "POST", {
              ...config,
              engines: enabled,
            });
            select(r.id);
          }, "Measuring…");
        }}
      >
        <Fields values={config} set={set} options={{ metric: metrics }} />
        <div className="actions">
          {["numpy", "python", "mojo"].map((name) => (
            <label key={name}>
              <input
                type="checkbox"
                checked={enabled.includes(name)}
                disabled={!sys.available.includes(name)}
                onChange={() =>
                  choose(
                    enabled.includes(name)
                      ? enabled.filter((n) => n !== name)
                      : [...enabled, name],
                  )
                }
              />
              {name} {!sys.available.includes(name) && "unavailable"}
            </label>
          ))}
        </div>
        <p>
          Baseline · {enabled[0] || "Select an engine"}. Uncheck and reselect to
          move an engine last.
        </p>
        <Button disabled={!enabled.length}>Run benchmark</Button>
      </form>
      {history.error?.message}
      {selected && (
        <>
          <label>
            Run history
            <select
              value={selected.id}
              onChange={(ev) => select(Number(ev.target.value))}
            >
              {rows.map((r: Row) => (
                <option key={r.id} value={r.id}>
                  #{r.id} · {new Date(r.created).toLocaleString()} ·{" "}
                  {r.config.count} × {r.config.dimension}
                </option>
              ))}
            </select>
          </label>
          <div className="grid">
            <Chart
              bars
              rows={selected.results}
              field="mean_ms"
              label="Batch latency · ms"
            />
            <Chart
              rows={rows
                .slice()
                .reverse()
                .map((r: Row) => ({
                  created: r.created,
                  ms: r.results[0].mean_ms,
                }))}
              field="ms"
              label="Baseline history · varying workloads"
            />
          </div>
          <Table rows={selected.results} />
          <details>
            <summary>Configuration</summary>
            <Json value={selected.config} />
          </details>
          <div className="actions">
            <button onClick={() => save("report.json", selected)}>JSON</button>
            <button
              onClick={() =>
                save(
                  "report.csv",
                  [
                    Object.keys(selected.results[0]),
                    ...selected.results.map((r: Row) => Object.values(r)),
                  ]
                    .map((r) => r.join(","))
                    .join("\n"),
                )
              }
            >
              CSV
            </button>
            <button onClick={() => remove("benchmarks/" + selected.id)}>
              Delete run
            </button>
          </div>
        </>
      )}
    </>
  );
}
export function Projection({ collection, run }: Row) {
  const [query, set] = useState({ query: "", group: "source" }),
    [dots, plot] = useState<Row[]>([]),
    [point, pick] = useState<Row>(),
    [scale, zoom] = useState(1),
    [pos, pan] = useState([0, 0]);
  const span = Math.max(
    0.001,
    ...dots.flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]),
  );
  const groups = Array.from(
    new Set(dots.map((d) => String(d.metadata[query.group] ?? "Other"))),
  );
  return (
    <>
      <p>
        PCA approximates distances for the first 500 vectors. Drag to pan. White
        rings mark five neighbors. The query is pink.
      </p>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          run(async () => {
            plot(
              await request("projection", "POST", {
                collection_id: collection.id,
                ...(query.query
                  ? collection.model === "manual"
                    ? { vector: JSON.parse(query.query) }
                    : { query: query.query }
                  : {}),
              }),
            );
            pick(undefined);
            pan([0, 0]);
            zoom(1);
          });
        }}
      >
        <Fields values={query} set={set} />
        <Button>Project vectors</Button>
      </form>
      <label>
        Zoom
        <input
          type="range"
          min=".5"
          max="8"
          step=".1"
          value={scale}
          onChange={(ev) => zoom(+ev.target.value)}
        />
      </label>
      <svg
        className="plot"
        viewBox="0 0 700 400"
        onPointerDown={(ev) => ev.currentTarget.setPointerCapture(ev.pointerId)}
        onPointerMove={(ev) => {
          const width = ev.currentTarget.clientWidth;
          if (ev.buttons)
            pan(([x, y]) => [
              x + (ev.movementX * 700) / width,
              y + (ev.movementY * 700) / width,
            ]);
        }}
      >
        {dots.map((p) => (
          <circle
            key={p.id}
            cx={350 + pos[0] + (p.x / span) * 175 * scale}
            cy={200 + pos[1] - (p.y / span) * 175 * scale}
            r={p.id === "query" ? 8 : 5}
            stroke={p.neighbor ? "white" : "none"}
            strokeWidth={2}
            fill={
              p.id === "query"
                ? "#f472b6"
                : "hsl(" +
                  groups.indexOf(String(p.metadata[query.group] ?? "Other")) *
                    137 +
                  " 80% 62%)"
            }
            tabIndex={0}
            onFocus={() => pick(p)}
            onPointerDown={() => pick(p)}
          >
            <title>
              #{p.id} {p.source}
            </title>
          </circle>
        ))}
      </svg>
      {!dots.length && <p>No points displayed.</p>}
      {point && <Json value={point} />}
    </>
  );
}
export function Playground({ run }: Row) {
  const [path, change] = useState("health"),
    [method, choose] = useState("GET"),
    [params, set] = useState({
      id: 1,
      vector_id: 1,
      collection_id: 1,
      headers: "{}",
    }),
    [body, edit] = useState("{}"),
    [response, show] = useState<Row>();
  const paths: Row = {
    health: "GET",
    "vectors/compute": "POST",
    system: "GET",
    stats: "GET",
    engines: "GET",
    activity: "GET",
    collections: "GET POST",
    "collections/{id}": "GET PATCH DELETE",
    "collections/{id}/vectors": "GET POST DELETE",
    "collections/{id}/vectors/{vector_id}": "DELETE",
    embeddings: "POST",
    "embeddings/batch": "POST",
    search: "POST",
    "search/batch": "POST",
    projection: "POST",
    documents: "GET",
    "documents/{id}": "GET DELETE",
    benchmarks: "GET POST",
    "benchmarks/{id}": "GET DELETE",
    settings: "GET PATCH",
  };
  const url =
    api +
    path
      .replace("{id}", String(params.id))
      .replace("{vector_id}", String(params.vector_id));
  const write = ["POST", "PATCH"].includes(method);
  const init = {
    method,
    headers: { "Content-Type": "application/json" },
    body: write ? body : undefined,
  };
  const quote = (s: string) => "'" + s.replaceAll("'", "'\\''") + "'";
  const curl =
    "curl -X " +
    method +
    " " +
    quote(url) +
    " -H 'Content-Type: application/json'" +
    (write ? " -d " + quote(body) : "");
  return (
    <>
      <p>
        Only configured VectorX endpoints are available. Examples omit private
        headers. Use Swagger for multipart uploads.
      </p>
      <label>
        Endpoint
        <select
          value={path}
          onChange={(ev) => {
            change(ev.target.value);
            choose(paths[ev.target.value].split(" ")[0]);
          }}
        >
          {Object.keys(paths).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label>
        Method
        <select value={method} onChange={(ev) => choose(ev.target.value)}>
          {paths[path].split(" ").map((m: string) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </label>
      <Fields
        values={params}
        names={Object.keys(params).filter(
          (k) => path.includes("{" + k + "}") || k === "headers",
        )}
        set={set}
      />
      {write && (
        <label>
          Request JSON
          <textarea value={body} onChange={(ev) => edit(ev.target.value)} />
        </label>
      )}
      <Button
        onClick={() => {
          if (method === "DELETE" && !confirm("Delete this record?")) return;
          run(async () => {
            if (write) JSON.parse(body);
            const start = performance.now();
            const r = await fetch(url, {
              ...init,
              redirect: "error",
              signal: AbortSignal.timeout(300000),
              headers: {
                ...init.headers,
                "X-API-Key": sessionStorage.getItem("key") || "",
                ...JSON.parse(params.headers),
              },
            });
            show({
              status: r.status,
              ms: performance.now() - start,
              data: await r.json(),
            });
          });
        }}
      >
        Execute
      </Button>
      <pre>{curl}</pre>
      <button onClick={() => run(() => navigator.clipboard.writeText(curl))}>
        Copy request
      </button>
      <pre>
        {'import requests\nrequests.request("' +
          method +
          '", "' +
          url +
          '", headers={"Content-Type":"application/json"}' +
          (write ? ", data=" + JSON.stringify(body) : "") +
          ")"}
      </pre>
      <pre>
        fetch({JSON.stringify(url)}, {JSON.stringify(init, null, 2)})
      </pre>
      {response && (
        <>
          <Json value={response} />
          <button
            onClick={() =>
              run(() =>
                navigator.clipboard.writeText(JSON.stringify(response.data)),
              )
            }
          >
            Copy response
          </button>
        </>
      )}
    </>
  );
}
