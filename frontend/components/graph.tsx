import { useMemo, useState, useRef } from "react";
import { request, Row } from "./common";

type Node = {
  name: string;
  text: string;
  vector: number[];
  count: number;
  pos: number[];
};
export function relationGraph(rows: Row[]) {
  const groups = new Map<string, Node>();
  for (const row of rows) {
    const key = row.document_id ? "doc" + row.document_id : "vector" + row.id;
    if (!groups.has(key) && groups.size >= 48) continue;
    const node = groups.get(key) || {
      name:
        row.source ||
        (typeof row.metadata?.name === "string" && row.metadata.name) ||
        "Vector " + row.id,
      text: row.content || "",
      count: 0,
      vector: Array(row.vector.length).fill(0),
      pos: [],
    };
    node.count++;
    row.vector.forEach((x: number, i: number) => (node.vector[i] += x));
    groups.set(key, node);
  }
  const nodes = Array.from(groups.values());
  nodes.forEach((n, i) => {
    const norm = Math.hypot(...n.vector) || 1;
    n.vector = n.vector.map((x) => x / norm);
    const t = i * 2.39996,
      y = 1 - (2 * (i + 0.5)) / nodes.length,
      r = Math.sqrt(1 - y * y);
    n.pos = [Math.cos(t) * r, y, Math.sin(t) * r];
  });
  const pairs = nodes
    .flatMap((a, i) =>
      nodes.slice(i + 1).map((b, j) => ({
        a: i,
        b: i + j + 1,
        score: a.vector.reduce((s, x, k) => s + x * b.vector[k], 0),
      })),
    )
    .sort((a, b) => b.score - a.score);
  const edges = [
    ...new Set(
      nodes.flatMap((_, i) =>
        pairs.filter((e) => e.a === i || e.b === i).slice(0, 3),
      ),
    ),
  ];
  // Repel nearby nodes and pull similar documents together in three dimensions.
  for (let step = 0; step < 80; step++) {
    const force = nodes.map((n) => n.pos.map((x) => -x * 0.08));
    function link(a: number, b: number, weight: number) {
      const delta = nodes[a].pos.map((x, k) => x - nodes[b].pos[k]);
      const dist = Math.hypot(...delta) + 0.001;
      const factor = weight
        ? (-(dist - weight) * 0.18) / dist
        : 0.024 / dist ** 3;
      delta.forEach((x, k) => {
        force[a][k] += x * factor;
        force[b][k] -= x * factor;
      });
    }
    for (const e of pairs) link(e.a, e.b, 0);
    for (const e of edges) link(e.a, e.b, 1.2 - 0.85 * e.score);
    nodes.forEach(
      (n, i) => (n.pos = n.pos.map((x, k) => x + 0.13 * force[i][k])),
    );
  }
  return { nodes, edges };
}
export function Graph({
  collection,
  sample,
}: {
  collection: Row;
  sample?: Row[];
}) {
  const [rows, fill] = useState<Row[]>(sample || []);
  const [message, say] = useState("");
  const [chosen, select] = useState(0);
  const [minimum, filter] = useState(0);
  const [angle, turn] = useState([-0.65, 0.3]);
  const drag = useRef<number[]>([]);
  const { nodes, edges } = useMemo(() => relationGraph(rows), [rows]);
  const radius = Math.max(0.01, ...nodes.map((n) => Math.hypot(...n.pos)));
  const [yaw, pitch] = angle;
  const points = nodes.map(({ pos: [x, y, z] }, i) => {
    const dx = x * Math.cos(yaw) + z * Math.sin(yaw),
      dz = z * Math.cos(yaw) - x * Math.sin(yaw);
    const dy = y * Math.cos(pitch) - dz * Math.sin(pitch);
    const depth = (y * Math.sin(pitch) + dz * Math.cos(pitch)) / radius;
    const scale = (180 / radius) * (1 + 0.13 * depth);
    return { i, x: 340 + dx * scale, y: 215 + dy * scale, depth };
  });
  const visible = edges.filter((e) => e.score >= minimum);
  const near = visible
    .filter((e) => e.a === chosen || e.b === chosen)
    .map((e) => ({ id: e.a === chosen ? e.b : e.a, score: e.score }))
    .sort((a, b) => b.score - a.score);
  const focus = nodes[chosen];
  return (
    <details open={!!sample}>
      <summary>3D knowledge graph · Document similarity</summary>
      <p>
        Each node represents a document or an imported vector. Links show the
        three closest neighbors per node by cosine similarity. Drag to rotate.
        Select a node to inspect its connections.
      </p>
      {!sample && (
        <button
          type="button"
          onClick={async () => {
            say("Mapping…");
            try {
              const data = await request(
                "collections/" +
                  collection.id +
                  "/vectors?limit=" +
                  Math.min(300, Math.floor(500000 / collection.dimension)),
              );
              fill(data);
              select(0);
              say(data.length ? "" : "Add documents or vectors first.");
            } catch (e) {
              say(String(e));
            }
          }}
        >
          Map connections
        </button>
      )}
      {message && <p>{message}</p>}
      {focus && (
        <>
          <p>
            {nodes.length} nodes · {visible.length} links · Sampled from the
            first {rows.length} of {collection.count} vectors, up to 48 nodes
          </p>
          <div className="network">
            <svg
              viewBox="0 0 680 430"
              aria-label="Document relationships"
              onPointerDown={(e) => {
                drag.current = [e.clientX, e.clientY, ...angle];
                (e.target as Element).setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (drag.current.length) {
                  const [x, y, a, b] = drag.current;
                  turn([
                    a + (e.clientX - x) * 0.01,
                    b + (e.clientY - y) * 0.01,
                  ]);
                }
              }}
              onLostPointerCapture={() => (drag.current = [])}
            >
              {visible.map(({ a, b, score }) => (
                <line
                  key={a + "-" + b}
                  x1={points[a].x}
                  y1={points[a].y}
                  x2={points[b].x}
                  y2={points[b].y}
                  stroke={
                    chosen === a || chosen === b
                      ? "var(--cyan)"
                      : "var(--muted)"
                  }
                  strokeWidth={1 + Math.max(score, 0) * 3}
                  opacity={chosen === a || chosen === b ? 0.9 : 0.24}
                />
              ))}
              {[...points]
                .sort((a, b) => a.depth - b.depth)
                .map(({ i, x, y, depth }) => (
                  <g
                    key={i}
                    transform={"translate(" + x + " " + y + ")"}
                    role="button"
                    tabIndex={0}
                    aria-label={nodes[i].name}
                    onClick={() => select(i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        select(i);
                      }
                    }}
                  >
                    <title>{nodes[i].name}</title>
                    {i === chosen && (
                      <circle r="21" fill="var(--accent)" opacity=".25" />
                    )}
                    <circle
                      r={9 + depth * 3}
                      fill={
                        i === chosen
                          ? "var(--accent)"
                          : near.some((item) => item.id === i)
                            ? "var(--cyan)"
                            : "var(--muted)"
                      }
                      stroke="var(--bg)"
                      strokeWidth={2}
                    />
                    {(nodes.length <= 10 || i === chosen) && (
                      <text
                        y="-23"
                        textAnchor="middle"
                        fill="var(--text)"
                        stroke="var(--panel)"
                        strokeWidth="4"
                        paintOrder="stroke"
                      >
                        {nodes[i].name.slice(0, 25)}
                      </text>
                    )}
                  </g>
                ))}
            </svg>
            <section>
              <label>
                Inspect node
                <select
                  value={chosen}
                  onChange={(e) => select(Number(e.target.value))}
                >
                  {nodes.map((n, i) => (
                    <option key={i} value={i}>
                      {n.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Minimum cosine · {minimum.toFixed(2)}
                <input
                  type="range"
                  min="-1"
                  max="1"
                  step=".01"
                  value={minimum}
                  onChange={(e) => filter(Number(e.target.value))}
                />
              </label>
              <p>
                {focus.count} sampled {focus.count === 1 ? "vector" : "vectors"}
              </p>
              <p>{focus.text.slice(0, 200)}</p>
              {near.map((n) => (
                <button type="button" key={n.id} onClick={() => select(n.id)}>
                  {nodes[n.id].name} <code>{n.score.toFixed(3)}</code>
                </button>
              ))}
              {!near.length && <p>No links at this threshold.</p>}
            </section>
          </div>
        </>
      )}
    </details>
  );
}
