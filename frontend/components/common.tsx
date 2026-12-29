import { useQuery } from "@tanstack/react-query";
export const origin =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export const api = origin + "/api/v1/";
export const hosted = process.env.NEXT_PUBLIC_WORKSPACES === "1";
export function workspaceKey() {
  if (!hosted) return sessionStorage.getItem("key") || "";
  const signed = sessionStorage.getItem("passkey");
  if (signed) return signed;
  let key = localStorage.getItem("vectorx.workspace");
  if (!key) {
    key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    localStorage.setItem("vectorx.workspace", key);
  }
  return key;
}
export const metrics = ["cosine", "dot", "euclidean", "manhattan"];
export type Row = Record<string, any>;
export async function request(path: string, method = "GET", body?: any) {
  const form = body instanceof FormData;
  const r = await fetch(api + path, {
    method,
    redirect: "error",
    headers: {
      "X-API-Key": workspaceKey(),
      ...(!form && body ? { "Content-Type": "application/json" } : {}),
    },
    body: form ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(300000),
  });
  const data = await r.json();
  if (!r.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : JSON.stringify(data.detail),
    );
  return data;
}
export function useData(path: string) {
  return useQuery({
    queryKey: [path],
    queryFn: () => request(path),
    enabled: !!path,
    retry: hosted ? 2 : false,
    refetchInterval: 15000,
  });
}
export function save(name: string, data: any) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([typeof data === "string" ? data : JSON.stringify(data, null, 2)]),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Fields({
  values,
  set,
  options = {},
  names = Object.keys(values),
}: {
  values: Row;
  set: (x: any) => void;
  options?: Row;
  names?: string[];
}) {
  return (
    <div className="fields">
      {names.map((k) => (
        <label key={k}>
          {k.replaceAll("_", " ")}
          {options[k] ? (
            <select
              value={values[k]}
              onChange={(ev) => set({ ...values, [k]: ev.target.value })}
            >
              {options[k].map((o: string) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ) : (
            <input
              type={typeof values[k] === "number" ? "number" : "text"}
              value={values[k]}
              onChange={(ev) =>
                set({
                  ...values,
                  [k]:
                    typeof values[k] === "number"
                      ? Number(ev.target.value)
                      : ev.target.value,
                })
              }
            />
          )}
        </label>
      ))}
    </div>
  );
}
export function Table({ rows }: { rows: Row[] }) {
  if (!rows?.length) return <p>No records yet.</p>;
  const keys = Object.keys(rows[0]);
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {keys.map((k) => (
              <th key={k}>{k.replaceAll("_", " ")}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {keys.map((k) => (
                <td key={k}>
                  {typeof r[k] === "number"
                    ? Number(r[k].toFixed(4))
                    : (r[k] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Json({ value }: { value: any }) {
  return <pre>{JSON.stringify(value, null, 2)}</pre>;
}

export function Pager({
  offset,
  total,
  step,
  change,
}: {
  offset: number;
  total: number;
  step: number;
  change: (offset: number) => void;
}) {
  if (!total) return <p>No vectors yet.</p>;
  return (
    <nav className="actions" aria-label="Vector pages">
      <button
        type="button"
        disabled={!offset}
        onClick={() => change(Math.max(0, offset - step))}
      >
        Previous
      </button>
      <span>
        {offset + 1}–{Math.min(total, offset + step)} of {total}
      </span>
      <button
        type="button"
        disabled={offset + step >= total}
        onClick={() => change(offset + step)}
      >
        Next
      </button>
    </nav>
  );
}

// Retain at most three local PDF handles until reload, keyed by file digest.
export const recentPdfs = new Map<string, File>();
export function uploadDocument(
  path: string,
  file: File,
  progress: (percent: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    if (file.size > 5 * 1024 * 1024) {
      reject(Error(file.name + " exceeds 5 MiB"));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open("POST", api + path);
    xhr.timeout = 300000;
    xhr.setRequestHeader("X-API-Key", workspaceKey());
    xhr.responseType = "json";
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable)
        progress(Math.floor((100 * ev.loaded) / ev.total));
    };
    xhr.upload.onload = () => progress(100);
    xhr.ontimeout = () => reject(Error("Upload timed out"));
    xhr.onerror = () => reject(Error("Could not reach the upload service"));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        if (file.name.toLowerCase().endsWith(".pdf") && xhr.response?.digest) {
          recentPdfs.set(xhr.response.digest, file);
          if (recentPdfs.size > 3)
            recentPdfs.delete(recentPdfs.keys().next().value!);
        }
        resolve();
      } else
        reject(
          Error(
            file.name + " · " + (xhr.response?.detail || "HTTP " + xhr.status),
          ),
        );
    };
    const data = new FormData();
    data.append("file", file);
    xhr.send(data);
  });
}
