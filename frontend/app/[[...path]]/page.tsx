"use client";
import { Graph } from "../../components/graph";
import { Compare, Explained } from "../../components/insights";
import { Studio } from "../../components/studio";
import { Accounts } from "../../components/accounts";
import { Sparkles } from "lucide-react";
import { Projection } from "../../components/projection";
import BrowserSearch from "../../components/browser-search";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Activity,
  Database,
  FileText,
  Search,
  ChartNoAxesCombined,
  PanelsTopLeft,
  Orbit,
  Terminal,
  Settings,
  BookOpen,
  Info,
  PanelLeft,
  Command,
  Layers,
  ChevronRight,
  ArrowUpRight,
  Sun,
  Moon,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  Fields,
  Pager,
  uploadDocument,
  hosted,
  workspaceKey,
  Json,
  metrics,
  origin,
  request,
  Row,
  save,
  Table,
  useData,
} from "../../components/common";
import { Overview, Lab, Playground } from "../../components/analysis";
import { Button } from "../../components/ui/button";
const routes = [
  "dashboard",
  "collections",
  "documents",
  "search",
  "studio",
  "benchmarks",
  "visualizer",
  "activity",
  "api-playground",
  "settings",
  "docs",
  "about",
];
const icons = [
  PanelsTopLeft,
  Database,
  FileText,
  Search,
  Sparkles,
  ChartNoAxesCombined,
  Orbit,
  Activity,
  Terminal,
  Settings,
  BookOpen,
  Info,
];
const title = (s: string) =>
  s === "api-playground"
    ? "API playground"
    : s.charAt(0).toUpperCase() + s.slice(1);
function Brand() {
  return (
    <Link href="/" className="brand">
      <Layers />
      VectorX
    </Link>
  );
}
export default function Page() {
  const [client] = useState(() => new QueryClient());
  const path = usePathname();
  if (
    process.env.NEXT_PUBLIC_BROWSER_SEARCH === "1" ||
    (hosted && path === "/demo")
  )
    return <BrowserSearch />;
  return (
    <QueryClientProvider client={client}>
      <Shell />
    </QueryClientProvider>
  );
}
function Shell() {
  const path = usePathname();
  const [, page, id] = path.split("/");
  const [collapsed, toggle] = useState(false),
    [light, theme] = useState(false),
    [filter, find] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    theme(localStorage.theme === "light");
    function key(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        dialog.current?.showModal();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    dialog.current?.close();
    if (innerWidth <= 800) toggle(false);
  }, [path]);
  const system = useData("system");
  const mode = (
    <button
      aria-label="Toggle theme"
      onClick={() => {
        localStorage.theme = light ? "dark" : "light";
        theme(!light);
      }}
    >
      {light ? <Moon /> : <Sun />}
    </button>
  );
  const links = routes.map((route, i) => {
    const Icon = icons[i];
    return (
      <Link
        key={route}
        href={"/" + route}
        className={page === route ? "active" : ""}
      >
        <Icon />
        {title(route)}
      </Link>
    );
  });
  return (
    <div
      className={(light ? "light " : "") + (collapsed ? "toggle " : "") + "app"}
    >
      <dialog ref={dialog}>
        <input
          placeholder="Go to…"
          aria-label="Find page"
          value={filter}
          onChange={(e) => find(e.target.value)}
        />
        {links.filter((_, i) => routes[i].includes(filter.toLowerCase()))}
      </dialog>
      {!page ? (
        <>
          <header>
            <Brand />
            <Link href="/docs">Documentation</Link>
            {mode}
            <Button asChild>
              <Link href="/dashboard">
                Open console <ArrowUpRight />
              </Link>
            </Button>
          </header>
          <main className="landing">
            <section className="hero">
              <small>VECTOR SEARCH ENGINE</small>
              <h1>
                Search smarter.
                <br />
                <em>Compute faster.</em>
              </h1>
              <p>
                Index documents, inspect semantic matches and measure exact
                vector search across Python, NumPy and Mojo.
              </p>
              <Button asChild>
                <Link href="/collections">
                  Create collection <ChevronRight />
                </Link>
              </Button>{" "}
              {hosted ? (
                <>
                  <Link href="/showcase">Explore live sample data</Link>
                  <Link href="/demo">Try browser-only search</Link>
                </>
              ) : (
                <Link href="/about">Architecture</Link>
              )}
            </section>
            <div className="panel">
              <h2>Live workspace</h2>
              {hosted && (
                <p>
                  Your cloud workspace is linked to this browser. Save your
                  access key in <Link href="/settings">Settings</Link> to
                  reconnect on another device. Use sample or non-sensitive files
                  only.
                </p>
              )}
              <Overview />
            </div>
            <InfoPage />
          </main>
        </>
      ) : (
        <>
          <aside>
            <Brand />
            {links}
            <small>
              {system.data
                ? "● " + system.data.active + " active"
                : "API disconnected"}
            </small>
          </aside>
          <div className="workspace">
            <header>
              <button
                aria-label="Navigation"
                onClick={() => toggle(!collapsed)}
              >
                <PanelLeft />
              </button>
              Workspace <ChevronRight /> {title(page)}{" "}
              <button
                className="push"
                onClick={() => dialog.current?.showModal()}
              >
                <Command /> K
              </button>
              {mode}
            </header>
            <motion.main
              key={path}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h1>{title(page)}</h1>
              {page === "settings" && <Access />}
              {system.error ? (
                <p role="alert">
                  {system.error.message} · Check the API URL and key in
                  Settings.
                </p>
              ) : system.data ? (
                <Workspace page={page} id={Number(id)} sys={system.data} />
              ) : (
                <div className="skeleton" />
              )}
            </motion.main>
          </div>
        </>
      )}
    </div>
  );
}
function Access() {
  const [message, notify] = useState("");
  if (hosted)
    return (
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          const token = String(
            new FormData(ev.currentTarget).get("token"),
          ).trim();
          if (!/^[a-f0-9]{64}$/.test(token)) {
            notify("Enter the 64-character workspace key.");
            return;
          }
          sessionStorage.removeItem("passkey");
          localStorage.setItem("vectorx.workspace", token);
          sessionStorage.removeItem("collection");
          location.reload();
        }}
      >
        <h2>Workspace access</h2>
        <Accounts />
        <p>
          This browser stores your private workspace key. Save a copy before
          clearing browser data or switching devices. Anyone with the key can
          read and delete your data.
        </p>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(workspaceKey());
              notify("Key copied. Store it securely.");
            } catch {
              notify("Allow clipboard access and try again.");
            }
          }}
        >
          Copy workspace key
        </button>
        <p aria-live="polite">{message}</p>
        <details>
          <summary>Use an existing workspace</summary>
          <label>
            Workspace key
            <input
              type="password"
              autoComplete="off"
              name="token"
              required
              pattern="[a-f0-9]{64}"
            />
          </label>
          <button>Switch workspace</button>
        </details>
      </form>
    );

  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        sessionStorage.setItem(
          "key",
          String(new FormData(ev.currentTarget).get("token")),
        );
        location.reload();
      }}
    >
      <label>
        API key for this tab
        <input type="password" name="token" />
      </label>
      <button>Connect</button>
    </form>
  );
}
function InfoPage() {
  return (
    <section>
      <h2>Getting started</h2>
      <p>
        Create a collection, upload text under Documents and open Search to ask
        a question. Run Benchmarks to compare identical batches on your
        hardware.
      </p>
      <h2>Architecture</h2>
      <p>Next.js → FastAPI → Sentence Transformers → SQLite</p>
      <p>
        The exact search engine scans contiguous Float32 batches. Auto uses the
        verified Mojo CPU kernel when available and NumPy otherwise. Benchmarks
        include the cost of calling each engine.
      </p>
      <h2>API reference</h2>
      <p>
        Send an X-API-Key header on protected deployments. Use the playground to
        test requests.
      </p>
      {hosted && (
        <p>
          Use the workspace key from Settings as X-API-Key. Hosted inference
          uses quantized MiniLM on ONNX Runtime.
        </p>
      )}
      <a href={origin + "/docs"}>Swagger UI ↗</a>
      <h2>VectorX · MIT</h2>
      <p>
        By Amjad Azward. Original source is MIT licensed. Model and package
        licenses apply separately.
      </p>
      <a href="https://github.com/AmjadAzward/vextorX">GitHub repository ↗</a>
    </section>
  );
}
function Workspace({ page, id, sys }: { page: string; id: number; sys: Row }) {
  const collections = useData("collections?limit=500"),
    settings = useData("settings");
  const [selected, select] = useState(() =>
    Number(sessionStorage.getItem("collection") || 0),
  );
  useEffect(() => {
    if (id) sessionStorage.setItem("collection", String(id));
  }, [id]);
  const list: Row[] = collections.data || [];
  const current =
    list.find((r) => r.id === (id || selected)) || (!id ? list[0] : undefined);
  if (collections.error || settings.error)
    return <p role="alert">{String(collections.error || settings.error)}</p>;
  if (!settings.data || !collections.data) return <div className="skeleton" />;
  const requires = ["documents", "search", "visualizer"].includes(page);
  return (
    <>
      {requires && (
        <label>
          Collection
          <select
            value={current?.id || ""}
            onChange={(ev) => {
              sessionStorage.setItem("collection", ev.target.value);
              select(Number(ev.target.value));
            }}
          >
            {list.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {(requires || id) && !current ? (
        <Link href="/collections">Choose or create a collection →</Link>
      ) : (
        <Content
          key={page === "studio" ? "studio" : current?.id}
          {...{ page, id, sys, current, list, cfg: settings.data }}
        />
      )}
    </>
  );
}
function Content({ page, id, sys, current: c, list, cfg }: Row) {
  const cache = useQueryClient();
  const [busy, progress] = useState(""),
    [msg, notify] = useState(""),
    [result, show] = useState<any>(),
    [prefs, set] = useState(cfg);
  const [edit, change] = useState({
    name: id ? c.name : "",
    description: id ? c.description : "",
    metadata: JSON.stringify(id ? c.metadata : {}),
    model: cfg.model,
    metric: cfg.metric,
    dimension: 384,
  });
  const [query, update] = useState({
    query: "",
    metric: c?.metric || cfg.metric,
    engine: cfg.engine,
    k: cfg.k,
    algorithm: "exact",
    threshold: "",
    filters: "{}",
  });
  const endpoint = "collections/" + c?.id;
  const docs = useData(
    page === "documents" ? "documents?collection_id=" + c.id : "",
  );
  const [pageOffset, move] = useState(0);
  const offset = Math.min(
    pageOffset,
    Math.max(0, Math.floor(((c?.count || 0) - 1) / 100) * 100),
  );
  const vectors = useData(
    id ? endpoint + "/vectors?limit=100&offset=" + offset : "",
  );
  const log = useData(page === "activity" ? "activity" : "");
  async function run(fn: () => Promise<any>, label = "Working…") {
    notify("");
    progress(label);
    try {
      const value = await fn();
      if (value !== undefined) show(value);
      notify("Done");
      await cache.invalidateQueries();
    } catch (err) {
      notify(String(err));
      await cache.invalidateQueries();
    } finally {
      progress("");
    }
  }
  function remove(path: string) {
    if (confirm("Permanently delete this data?"))
      run(async () => {
        await request(path, "DELETE");
        show(undefined);
        if (path === endpoint) location.assign("/collections");
      });
  }
  function upload(files: FileList | null) {
    if (!files?.length || busy) return;
    const items = Array.from(files);
    run(async () => {
      for (const [i, file] of items.entries()) {
        const label = i + 1 + " / " + items.length + " · " + file.name;
        progress("Uploading 0% · " + label);
        await uploadDocument(
          "documents/upload?collection_id=" +
            c.id +
            "&size=" +
            prefs.size +
            "&overlap=" +
            prefs.overlap,
          file,
          (percent) =>
            progress(
              (percent === 100 ? "Indexing…" : "Uploading " + percent + "%") +
                " · " +
                label,
            ),
        );
      }
    });
  }
  const engines = ["auto", ...sys.available];
  const options = {
    metric: metrics,
    model: sys.models,
    engine: engines,
    algorithm:
      c?.model === "manual" ? ["exact", "hnsw"] : ["exact", "hnsw", "hybrid"],
  };
  const err = docs.error || vectors.error || log.error;
  return (
    <>
      {err && <p role="alert">{err.message}</p>}
      {(busy || msg) && (
        <div role="status" onClick={() => notify("")}>
          {busy || msg}
        </div>
      )}
      <fieldset disabled={!!busy}>
        {page === "dashboard" ? (
          <>
            {hosted && <Link href="/showcase">Explore live sample data →</Link>}
            <Overview />
          </>
        ) : page === "collections" ? (
          <>
            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                run(async () => {
                  const { model, metric, dimension, ...data } = edit;
                  const row = await request(
                    id ? endpoint : "collections",
                    id ? "PATCH" : "POST",
                    {
                      ...data,
                      metadata: JSON.parse(edit.metadata),
                      ...(!id
                        ? {
                            model,
                            metric,
                            dimension: model === "manual" ? dimension : null,
                          }
                        : {}),
                    },
                  );
                  if (!id) location.assign("/collections/" + row.id);
                }, "Saving collection…");
              }}
            >
              <h2>{id ? c.name : "New collection"}</h2>
              <Fields
                values={edit}
                set={change}
                names={
                  id
                    ? ["name", "description", "metadata"]
                    : Object.keys(edit).filter(
                        (k) => k !== "dimension" || edit.model === "manual",
                      )
                }
                options={{ ...options, model: [...sys.models, "manual"] }}
              />
              <Button>{id ? "Save changes" : "Create collection"}</Button>
            </form>
            {id ? (
              <>
                <p>
                  {c.count} vectors · {c.model} · {c.dimension} dimensions ·{" "}
                  {c.metric}
                </p>
                <div className="actions">
                  <Link href="/documents">Documents</Link>
                  <button
                    onClick={() =>
                      run(async () => {
                        let all: Row[] = [];
                        for (let i = 0; i < c.count; i += 100)
                          all.push(
                            ...(await request(
                              endpoint + "/vectors?offset=" + i,
                            )),
                          );
                        save(
                          "vectors.json",
                          all.map(({ model, metadata, vector }) => ({
                            model,
                            metadata,
                            vector,
                          })),
                        );
                      })
                    }
                  >
                    Export JSON
                  </button>
                  <button onClick={() => remove(endpoint + "/vectors")}>
                    Clear collection
                  </button>
                  <button onClick={() => remove(endpoint)}>
                    Delete collection
                  </button>
                </div>
                <label>
                  Import vector JSON
                  <input
                    type="file"
                    accept=".json"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file)
                        run(async () =>
                          request(
                            endpoint + "/vectors",
                            "POST",
                            JSON.parse(await file.text()),
                          ),
                        );
                    }}
                  />
                </label>
                <h2>Stored vectors</h2>
                <Pager
                  offset={offset}
                  total={c.count}
                  step={100}
                  change={move}
                />
                {vectors.data?.map((r: Row) => (
                  <details key={r.id}>
                    <summary>
                      #{r.id} · {r.source || "Imported"}
                    </summary>
                    <Json value={r} />
                    <button
                      onClick={() => remove(endpoint + "/vectors/" + r.id)}
                    >
                      Delete vector
                    </button>
                  </details>
                ))}
              </>
            ) : (
              <Table
                rows={list.map((r: Row) => ({
                  name: <Link href={"/collections/" + r.id}>{r.name}</Link>,
                  vectors: r.count,
                  dimension: r.dimension,
                  metric: r.metric,
                  updated: new Date(r.updated).toLocaleString(),
                }))}
              />
            )}
          </>
        ) : page === "documents" ? (
          <>
            <Fields values={prefs} set={set} names={["size", "overlap"]} />
            <label
              className="drop"
              onDragOver={(ev) => ev.preventDefault()}
              onDrop={(ev) => {
                ev.preventDefault();
                upload(ev.dataTransfer.files);
              }}
            >
              Drop documents or choose files · 5 MiB each
              <input
                type="file"
                multiple
                accept=".pdf,.txt,.md,.json,.docx,.csv"
                onChange={(ev) => upload(ev.target.files)}
              />
            </label>
            <Table
              rows={docs.data?.map((r: Row) => ({
                source: (
                  <button
                    onClick={() => run(() => request("documents/" + r.id))}
                  >
                    {r.name}
                  </button>
                ),
                bytes: r.bytes,
                chunks: r.chunks,
                action: (
                  <button onClick={() => remove("documents/" + r.id)}>
                    Delete
                  </button>
                ),
              }))}
            />
            {result && <Json value={result} />}
          </>
        ) : page === "studio" ? (
          <Studio list={list} />
        ) : page === "search" ? (
          <>
            <form
              onSubmit={(ev) => {
                ev.preventDefault();
                show(undefined);
                run(() =>
                  request("search", "POST", {
                    ...query,
                    collection_id: c.id,
                    ...(c.model === "manual"
                      ? { query: null, vector: JSON.parse(query.query) }
                      : {}),
                    threshold:
                      query.threshold === "" ? null : Number(query.threshold),
                    filters: JSON.parse(query.filters),
                  }).then((data) => ({
                    ...data,
                    input: c.model === "manual" ? "" : query.query,
                    distance: query.metric,
                    cutoff: query.threshold,
                  })),
                );
              }}
            >
              <label>
                {c.model === "manual" ? "Vector JSON" : "Query"}
                <textarea
                  required
                  placeholder="What would you like to find?"
                  value={query.query}
                  onChange={(ev) =>
                    update({ ...query, query: ev.target.value })
                  }
                />
              </label>
              <Fields
                values={query}
                set={update}
                options={options}
                names={Object.keys(query).slice(1)}
              />
              {query.algorithm === "hybrid" && (
                <p>
                  Reciprocal rank fusion combines semantic similarity and BM25
                  keyword ranks. Leave threshold blank.
                </p>
              )}
              {query.algorithm === "hnsw" && (
                <p>
                  HNSW searches approximate candidates before applying filters.
                  Use exact search for Manhattan distance or exhaustive matches.
                </p>
              )}
              <Button>
                <Search />
                Run search
              </Button>
            </form>
            {result && (
              <>
                <h2>
                  {result.results.length}{" "}
                  {result.results.length === 1 ? "match" : "matches"} ·{" "}
                  {result.algorithm} · {result.engine} · {result.ms.toFixed(2)}{" "}
                  ms
                </h2>
                {result.results.map((r: Row, i: number) => (
                  <article key={r.id}>
                    <strong>
                      #{i + 1} {r.source || "Vector " + r.id}
                    </strong>
                    <code>
                      {result.metric} {r.score.toFixed(5)}
                    </code>
                    <Explained hit={r} result={result} />
                  </article>
                ))}
                <details>
                  <summary>Inspect JSON</summary>
                  <Json value={result} />
                </details>
                <button onClick={() => save("search.json", result)}>
                  Export results
                </button>
              </>
            )}
          </>
        ) : page === "settings" ? (
          <>
            <Fields values={prefs} set={set} options={options} />
            <Button
              onClick={() => run(() => request("settings", "PATCH", prefs))}
            >
              Save preferences
            </Button>
            <h2>System</h2>
            <Json value={sys} />
            <Link href="/collections">Manage stored data →</Link>
          </>
        ) : page === "activity" ? (
          <Table rows={log.data} />
        ) : page === "benchmarks" ? (
          <>
            <Compare />
            <Lab sys={sys} run={run} remove={remove} />
          </>
        ) : page === "visualizer" ? (
          <>
            <Graph collection={c} />
            <Projection collection={c} run={run} />
          </>
        ) : page === "api-playground" ? (
          <Playground run={run} />
        ) : (
          <InfoPage />
        )}
      </fieldset>
    </>
  );
}
