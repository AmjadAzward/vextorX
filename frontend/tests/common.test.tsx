import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { Table, Fields } from "../components/common";
test("table escapes sources and formats numbers", () => {
  const html = renderToStaticMarkup(
    <Table rows={[{ name: "<source>", score: 0.123456 }]} />,
  );
  assert.match(html, /&lt;source&gt;/);
  assert.match(html, /0.1235/);
  assert.match(renderToStaticMarkup(<Table rows={[]} />), /No records/);
});
test("engine choices", () =>
  assert.match(
    renderToStaticMarkup(
      <Fields
        values={{ engine: "numpy" }}
        options={{ engine: ["numpy", "python"] }}
        set={() => {}}
      />,
    ),
    /python/,
  ));

import { Pager, Json, uploadDocument } from "../components/common";
import { Projection } from "../components/projection";
import { Button } from "../components/ui/button";
test("pagination shows partial final pages with boundaries", () => {
  const first = renderToStaticMarkup(
    <Pager offset={0} step={100} total={205} change={() => {}} />,
  );
  assert.match(first, /disabled=""[^>]*>Previous/);
  assert.match(first, /1–100 of 205/);
  const last = renderToStaticMarkup(
    <Pager offset={200} step={100} total={205} change={() => {}} />,
  );
  assert.match(last, /201–205 of 205/);
  assert.match(last, /disabled=""[^>]*>Next/);
});
test("empty vector pagination", () =>
  assert.match(
    renderToStaticMarkup(
      <Pager offset={0} total={0} step={100} change={() => {}} />,
    ),
    /No vectors/,
  ));
test("reject oversized files before starting transport", async () => {
  await assert.rejects(
    uploadDocument(
      "documents/upload",
      new File([new Uint8Array(5242881)], "too-large.txt"),
      () => {},
    ),
    /5 MiB/,
  );
});
test("projection controls include nonlinear reducers and 3D", () => {
  const html = renderToStaticMarkup(
    <Projection collection={{ count: 601 }} run={() => {}} />,
  );
  for (const option of ["UMAP", "t-SNE", "PCA", "3D", "1–500 of 601"])
    assert.ok(html.includes(option));
});
test("missing measurements display a dash and preserve zero", () => {
  const html = renderToStaticMarkup(<Table rows={[{ ms: 0, bridge: null }]} />);
  assert.match(html, /<td>0<\/td><td>—<\/td>/);
});
test("inspection escapes user-provided markup", () =>
  assert.match(
    renderToStaticMarkup(<Json value={{ title: "<div>" }} />),
    /&lt;div&gt;/,
  ));
test("disabled actions use a native disabled button", () =>
  assert.match(
    renderToStaticMarkup(<Button disabled>Submit</Button>),
    /disabled=""/,
  ));
