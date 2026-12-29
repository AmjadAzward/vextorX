// Node.js 22+ or a browser with fetch. Pass a user workspace key at runtime.
export class Client {
  constructor(origin = "http://localhost:8000", key = "") {
    this.base = origin.replace(/\/$/, "") + "/api/v1/";
    this.key = key;
  }
  async request(path, method = "GET", body) {
    const form = body instanceof FormData;
    const res = await fetch(this.base + path, {
      method,
      redirect: "error",
      headers: {
        "X-API-Key": this.key,
        ...(body && !form ? { "Content-Type": "application/json" } : {}),
      },
      body: form ? body : JSON.stringify(body),
      signal: AbortSignal.timeout(300000),
    });
    const data = await res.json();
    if (!res.ok) throw Error(res.status + " " + JSON.stringify(data.detail));
    return data;
  }
  create(name, options = {}) {
    return this.request("collections", "POST", { ...options, name });
  }
  upload(cid, name, blob) {
    const body = new FormData();
    body.append("file", blob, name);
    return this.request(
      "documents/upload?collection_id=" + Number(cid),
      "POST",
      body,
    );
  }
  add(cid, records) {
    return this.request(
      "collections/" + Number(cid) + "/vectors",
      "POST",
      records,
    );
  }
  search(cid, options) {
    return this.request("search", "POST", { ...options, collection_id: cid });
  }
}
export class Shards {
  constructor(...nodes) {
    if (!nodes.length) throw Error("Supply at least one node");
    this.nodes = nodes;
  }
  async route(key) {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(key),
    );
    return this.nodes[new DataView(digest).getUint32(0) % this.nodes.length];
  }
  async upload(name, blob) {
    const [client, id] = await this.route(name);
    return client.upload(id, name, blob);
  }
  async add(key, records) {
    const [client, id] = await this.route(key);
    return client.add(id, records);
  }
  async search({ k = 5, metric = "cosine", algorithm = "exact", ...options }) {
    if (algorithm !== "exact")
      throw Error("Use exact search for comparable shard scores");
    const groups = await Promise.all(
      this.nodes.map(async ([client, id], shard) => {
        const { results } = await client.search(id, {
          ...options,
          k,
          metric,
          algorithm,
        });
        return results.map((hit) => ({ ...hit, shard }));
      }),
    );
    const sign = ["dot", "cosine"].includes(metric) ? -1 : 1;
    return groups
      .flat()
      .sort((a, b) => sign * (a.score - b.score))
      .slice(0, k);
  }
}
