import { test } from "node:test";
import assert from "node:assert/strict";
import { relationGraph } from "../components/graph";
test("group document chunks before measuring cosine and keep imported vectors separate", () => {
  const { nodes, edges } = relationGraph([
    { document_id: 9, id: 1, vector: [1, 0] },
    { document_id: 9, id: 2, vector: [0, 1] },
    { id: 9, vector: [1, 1] },
    { id: 3, vector: [0, 0] },
  ]);
  assert.equal(nodes.length, 3);
  assert.equal(nodes[0].count, 2);
  assert.equal(edges.length, 3);
  assert.ok(Math.abs(edges[0].score - 1) < 1e-6);
  assert.ok(nodes.every((n) => n.pos.every(Number.isFinite)));
});
