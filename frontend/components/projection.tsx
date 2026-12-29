import { useState } from "react";
import { Fields, Json, Pager, request, Row } from "./common";
import { Button } from "./ui/button";

async function reduce(
  rows: Row[],
  method: string,
  dimensions: number,
): Promise<Row[]> {
  if (method === "PCA" || !rows.length) return rows;
  const worker = new Worker(new URL("./reduce.worker.ts", import.meta.url));
  return new Promise<Row[]>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("Projection timed out. Try a smaller page.")),
      60000,
    );
    worker.onerror = () => reject(Error("Projection worker failed"));
    worker.onmessage = ({ data }) => {
      clearTimeout(timer);
      if (data.error) {
        reject(Error(data.error));
        return;
      }
      resolve(
        rows.map(({ features, ...r }, i) => ({
          ...r,
          x: data.coords[i][0],
          y: data.coords[i][1],
          z: data.coords[i][2] ?? 0,
        })),
      );
    };
    worker.postMessage({
      method,
      dimensions,
      features: rows.map((row) => row.features),
    });
  }).finally(() => worker.terminate());
}

export function Projection({ collection, run }: Row) {
  const [query, set] = useState({
    query: "",
    group: "source",
    method: "PCA",
    view: "2D",
    page_size: "500",
  });
  const [dots, plot] = useState<Row[]>([]),
    [point, pick] = useState<Row>(),
    [scale, zoom] = useState(1),
    [pos, pan] = useState([0, 0]),
    [angles, turn] = useState([0, 0]),
    [offset, start] = useState(0);
  const is3D = query.view === "3D",
    limit = Number(query.page_size);
  function project(from: number) {
    run(async () => {
      const dimensions = is3D ? 3 : 2;
      const rows = await request("projection", "POST", {
        collection_id: collection.id,
        offset: from,
        limit,
        dimensions,
        features: query.method !== "PCA",
        ...(query.query
          ? collection.model === "manual"
            ? { vector: JSON.parse(query.query) }
            : { query: query.query }
          : {}),
      });
      plot(await reduce(rows, query.method, dimensions));
      start(from);
      pick(undefined);
      pan([0, 0]);
      zoom(1);
      turn([0, 0]);
    }, "Projecting vectors…");
  }
  const span = Math.max(0.00001, ...dots.map((p) => Math.hypot(p.x, p.y, p.z)));
  const groups = Array.from(
    new Set(dots.map((d) => String(d.metadata[query.group] ?? "Other"))),
  );
  const [a, b] = angles.map((degrees) => (degrees * Math.PI) / 180);
  const projected = dots
    .map((p) => {
      const x = p.x * Math.cos(a) - p.z * Math.sin(a),
        z = p.x * Math.sin(a) + p.z * Math.cos(a);
      const depth = (z * Math.cos(b) + p.y * Math.sin(b)) / span;
      const factor = ((scale * 175) / span) * (is3D ? 3 / (3 - depth) : 1);
      return {
        p,
        depth,
        cx: 350 + pos[0] + x * factor,
        cy: 200 + pos[1] - (p.y * Math.cos(b) - z * Math.sin(b)) * factor,
      };
    })
    .sort((l, r) => l.depth - r.depth);
  return (
    <>
      <p>
        Each page is projected independently. Distances are approximate. White
        rings mark the five nearest neighbors on that page in the original
        space. The query is pink. Drag to pan.
      </p>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          project(offset);
        }}
      >
        <Fields
          values={query}
          set={(v) => {
            set(v);
            plot([]);
            pick(undefined);
            start(0);
          }}
          options={{
            method: ["PCA", "t-SNE", "UMAP"],
            view: ["2D", "3D"],
            page_size: ["100", "250", "500", "1000"],
          }}
        />
        <Button>Project vectors</Button>
      </form>
      <Pager
        offset={offset}
        total={collection.count}
        step={limit}
        change={project}
      />
      <div className="fields">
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
        {is3D &&
          ["Yaw", "Pitch"].map((name, i) => (
            <label key={name}>
              {name}
              <input
                type="range"
                min="-180"
                max="180"
                value={angles[i]}
                onChange={(ev) =>
                  turn(angles.map((v, j) => (j === i ? +ev.target.value : v)))
                }
              />
            </label>
          ))}
      </div>
      <svg
        className="plot"
        aria-label="Projected vectors"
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
        {projected.map(({ p, depth, cx, cy }) => (
          <circle
            key={p.id}
            cx={cx}
            cy={cy}
            r={p.id === "query" ? 8 : 5 + (is3D ? depth * 2 : 0)}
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
              #{p.id} {p.source} · {String(p.metadata[query.group] ?? "Other")}
            </title>
          </circle>
        ))}
      </svg>
      {!dots.length && <p>No points displayed.</p>}
      {point && <Json value={point} />}
    </>
  );
}
