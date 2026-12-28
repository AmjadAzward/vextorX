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
