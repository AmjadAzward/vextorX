import { test, expect } from "@playwright/test";
test("explain, verify a PDF, connect documents and measure recall", async ({
  page,
  request,
}) => {
  test.setTimeout(180000);
  const base = process.env.UI_URL || "http://localhost:3000";
  const api =
    (process.env.TEST_API_URL || "http://localhost:8000") + "/api/v1/";
  await page.setContent(
    '<p>Release notes</p><p style="break-before: page">Orion launches in November from the island.</p>',
  );
  const pdf = await page.pdf();
  await page.goto(base + "/collections");
  await page.getByText("Create collection", { exact: true }).waitFor();
  const key = await page.evaluate(
    () => localStorage.getItem("vectorx.workspace") || "",
  );
  const headers = { "X-API-Key": key };
  const created = await request.post(api + "collections", {
    headers,
    data: { name: "Orion " + Date.now() },
  });
  expect(created.status()).toBe(201);
  const { id } = await created.json();
  try {
    for (const [name, buffer] of [
      ["mission.pdf", pdf],
      [
        "plan.txt",
        Buffer.from("The space mission team is preparing launch plans."),
      ],
      ["weather.txt", Buffer.from("The island has mild winter weather.")],
    ] as const) {
      const upload = await request.post(
        api + "documents/upload?collection_id=" + id,
        {
          headers,
          multipart: {
            file: {
              name,
              mimeType: name.endsWith("pdf") ? "application/pdf" : "text/plain",
              buffer,
            },
          },
        },
      );
      expect(upload.status()).toBe(201);
    }
    await page.evaluate(
      (id) => sessionStorage.setItem("collection", String(id)),
      id,
    );
    await page.goto(base + "/search");
    await page.getByLabel("Query", { exact: true }).fill("Orion November");
    await page.getByLabel("algorithm").selectOption("hybrid");
    await page.getByText("Run search").click();
    const hit = page.locator("article").first();
    await expect(hit.locator("mark")).toHaveCount(2);
    await hit.getByText("Why this result?").click();
    await expect(hit.getByText(/Semantic rank 1/)).toBeVisible();
    await hit.getByText("Preview PDF").click();
    await hit
      .getByLabel("Original PDF")
      .setInputFiles({
        name: "other.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("wrong file"),
      });
    await expect(hit.getByText(/does not match/)).toBeVisible();
    await hit
      .getByLabel("Original PDF")
      .setInputFiles({
        name: "mission.pdf",
        mimeType: "application/pdf",
        buffer: pdf,
      });
    await expect(hit.getByText("2 matching words on this page")).toBeVisible();
    await expect(hit.locator(".paper .actions")).toContainText("2 / 2");
    await hit.getByText("Previous page").click();
    await expect(hit.locator(".paper .actions")).toContainText("1 / 2");
    await page.goto(base + "/visualizer");
    await page.getByText(/3D knowledge graph/).click();
    await page.getByText("Map connections").click();
    await expect(page.locator(".network g")).toHaveCount(3);
    await page.getByLabel("Inspect node").selectOption("1");
    await expect(page.getByLabel("Inspect node")).toHaveValue("1");
    await page.getByLabel(/Minimum cosine/).fill("-1");
    await expect(page.locator(".network line")).toHaveCount(3);
    if (process.env.GRAPH_SHOT)
      await page
        .locator(".network")
        .screenshot({ path: process.env.GRAPH_SHOT });
    await page.goto(base + "/benchmarks");
    await page.getByText(/Retrieval quality/).click();
    await page.getByText("Measure recall").click();
    await expect(page.getByText(/% recall at 10/)).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByText("Export reproducible run").click();
    expect((await download).suggestedFilename()).toBe("recall-42.json");
  } finally {
    expect(
      (await request.delete(api + "collections/" + id, { headers })).ok(),
    ).toBeTruthy();
  }
});
