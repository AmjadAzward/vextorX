import assert from "node:assert/strict";
import { Client, Shards } from "./vectorx.mjs";
const [a, b, key0, key1] = process.argv.slice(2);
const nodes = [
  [new Client(a), 1],
  [new Client(b), 1],
];
const shards = new Shards(...nodes);
assert.equal(await shards.route(key0), nodes[0]);
assert.equal(await shards.route(key1), nodes[1]);
await shards.add(key0, [{ model: "manual", vector: [2, 3] }]);
const hits = await shards.search({ metric: "euclidean", vector: [2, 3], k: 3 });
assert.deepEqual(
  hits.map((r) => r.shard),
  [0, 1, 0],
);
assert.equal(hits[0].score, 0);
