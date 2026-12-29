import { useEffect, useRef, useState } from "react";
import { recentPdfs, request, Row } from "./common";
import type { PDFDocumentProxy } from "pdfjs-dist";

export function terms(query: string) {
  return [...new Set(query.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])].slice(
    0,
    32,
  );
}
export function Passage({
  row,
  query = "",
  answer = "",
}: {
  row: Row;
  query?: string;
  answer?: string;
}) {
  const content: string = row.content || "";
  const match = answer && content.toLowerCase().indexOf(answer.toLowerCase());
  const words = new Set(terms(query));
  return (
    <>
      <p>
        {typeof match === "number" && match >= 0 ? (
          <>
            {content.slice(0, match)}
            <mark>{content.slice(match, match + answer.length)}</mark>
            {content.slice(match + answer.length)}
          </>
        ) : (
          content
            .split(/([\p{L}\p{N}]+)/gu)
            .map((token, i) =>
              words.has(token.toLowerCase()) ? (
                <mark key={i}>{token}</mark>
              ) : (
                token
              ),
            )
        )}
      </p>
      {row.document_id && row.source?.toLowerCase().endsWith(".pdf") && (
        <Preview
          key={row.id + query + answer}
          row={row}
          query={query}
          answer={answer}
        />
      )}
    </>
  );
}
function Preview({
  row,
  query,
  answer,
}: {
  row: Row;
  query: string;
  answer: string;
}) {
  const [opened, open] = useState(false);
  return (
    <>
      {opened ? (
        <>
          <button type="button" onClick={() => open(false)}>
            Close preview
          </button>
          <Reader {...{ row, query, answer }} />
        </>
      ) : (
        <button type="button" onClick={() => open(true)}>
          Preview PDF
        </button>
      )}
    </>
  );
}
function Reader({
  row,
  query,
  answer,
}: {
  row: Row;
  query: string;
  answer: string;
}) {
  const [digest, setDigest] = useState("");
  const [file, pick] = useState<File>();
  const [pdf, ready] = useState<PDFDocumentProxy>();
  const [page, go] = useState(1);
  const [status, note] = useState("Checking original…");
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    request("documents/" + row.document_id)
      .then((doc) => {
        if (!active) return;
        setDigest(doc.digest);
        pick(recentPdfs.get(doc.digest));
        note("Choose the original PDF to open it locally.");
      })
      .catch((e) => note(String(e)));
    return () => {
      active = false;
    };
  }, [row.document_id]);
  useEffect(() => {
    if (!file || !digest) return;
    let active = true,
      dispose = () => {};
    async function load(selected: File) {
      note("Verifying file…");
      if (selected.size > 5 * 1024 * 1024) throw Error("PDF exceeds 5 MiB");
      const data = await selected.arrayBuffer();
      const hash = Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
        (n) => n.toString(16).padStart(2, "0"),
      ).join("");
      if (hash !== digest)
        throw Error("This file does not match the indexed PDF.");
      const lib = await import("pdfjs-dist");
      if (!active) return;
      lib.GlobalWorkerOptions.workerSrc = "/runtime/pdf.worker.mjs";
      const root = location.origin + "/runtime/";
      const task = lib.getDocument({
        data,
        standardFontDataUrl: root + "standard_fonts/",
        wasmUrl: root + "wasm/",
        cMapUrl: root + "cmaps/",
        maxImageSize: 16000000,
      });
      dispose = () => {
        void task.destroy();
      };
      const doc = await task.promise;
      let best = 0,
        chosen = 1;
      const needle = (answer || row.content).toLowerCase().replace(/\s/g, "");
      const keywords = terms(answer || row.content);
      for (let i = 1; active && i <= doc.numPages; i++) {
        const pg = await doc.getPage(i);
        const text = (await pg.getTextContent()).items
          .map((t) => ("str" in t ? t.str : ""))
          .join(" ")
          .toLowerCase();
        const exact = text.replace(/\s/g, "").includes(needle);
        const score = keywords.filter((word) => text.includes(word)).length;
        if (exact || score > best) {
          chosen = i;
          best = score;
        }
        if (exact) break;
      }
      if (active) {
        go(chosen);
        ready(doc);
      }
    }
    load(file).catch((e) => {
      if (active) {
        note(String(e));
        pick(undefined);
      }
    });
    return () => {
      active = false;
      dispose();
    };
  }, [file, digest, answer, row.content]);
  useEffect(() => {
    if (!pdf) return;
    let active = true,
      cancel = () => {};
    async function render(doc: PDFDocumentProxy) {
      const lib = await import("pdfjs-dist");
      const pg = await doc.getPage(page);
      if (!active || !canvas.current) return;
      const base = pg.getViewport({ scale: 1 });
      const viewport = pg.getViewport({
        scale: Math.min(2, 1600 / Math.max(base.width, base.height)),
      });
      const el = canvas.current;
      el.width = viewport.width;
      el.height = viewport.height;
      const task = pg.render({ canvas: el, viewport });
      cancel = () => task.cancel();
      await task.promise;
      const text = await pg.getTextContent();
      if (!active) return;
      const ctx = el.getContext("2d")!;
      const words = new Set(terms(answer || query));
      let count = 0;
      for (const item of text.items) {
        if (!("str" in item) || !item.str) continue;
        const [a, b, , , x, y] = lib.Util.transform(
          viewport.transform,
          item.transform,
        );
        const height = Math.hypot(a, b);
        const width = item.width * viewport.scale;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(Math.atan2(b, a));
        ctx.fillStyle = "rgba(255,202,20,.42)";
        ctx.font = height + "px sans-serif";
        const scale = width / (ctx.measureText(item.str).width || 1);
        for (const m of item.str.matchAll(/[\p{L}\p{N}]+/gu)) {
          if (!words.has(m[0].toLowerCase())) continue;
          ctx.fillRect(
            ctx.measureText(item.str.slice(0, m.index)).width * scale,
            -height * 0.85,
            ctx.measureText(m[0]).width * scale,
            height,
          );
          count++;
        }
        ctx.restore();
      }
      note(
        count
          ? count + " matching words on this page"
          : "No matching text layer here. See the extracted passage above.",
      );
    }
    render(pdf).catch((e) => {
      if (active) note(String(e));
    });
    return () => {
      active = false;
      cancel();
    };
  }, [pdf, page, answer, query]);
  return (
    <div className="paper">
      <p aria-live="polite">{status}</p>
      {digest && !file && (
        <input
          aria-label="Original PDF"
          type="file"
          accept=".pdf"
          onChange={(ev) => pick(ev.target.files?.[0])}
        />
      )}
      {pdf && (
        <>
          <div className="actions">
            <button
              type="button"
              disabled={page === 1}
              onClick={() => go(page - 1)}
            >
              Previous page
            </button>{" "}
            {page} / {pdf.numPages}{" "}
            <button
              type="button"
              disabled={page === pdf.numPages}
              onClick={() => go(page + 1)}
            >
              Next page
            </button>
          </div>
          <canvas aria-label="PDF page" ref={canvas} />
        </>
      )}
    </div>
  );
}
