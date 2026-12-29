import { test, expect } from "@playwright/test";
test("browse pages, rerank HNSW candidates and rotate projections", async ({
  page,
}) => {
  test.setTimeout(150000);
  const base = process.env.UI_URL || "http://localhost:3000";
  const name = "Projection " + Date.now();
  await page.goto(base + "/collections");
  await page.getByLabel("name", { exact: true }).fill(name);
  await page.getByRole("combobox", { name: "model" }).selectOption("manual");
  await page.getByLabel("dimension").fill("5");
  await page.getByText("Create collection", { exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible({
    timeout: 30000,
  });
  const detail = page.url();
  const vectors = Array.from({ length: 540 }, (_, i) => ({
    model: "manual",
    vector: Array.from({ length: 5 }, (_, j) => Math.sin((i + 1) * (j + 1))),
    metadata: { group: i % 3 },
  }));
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "vectors.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(vectors)),
    });
  await expect(page.getByText("1–100 of 540")).toBeVisible({ timeout: 20000 });
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("101–200 of 540")).toBeVisible();
  await page.goto(base + "/search");
  await page.getByRole("combobox", { name: "algorithm" }).selectOption("hnsw");
  await page.getByLabel("Vector JSON").fill(JSON.stringify(vectors[2].vector));
  await page.getByText("Run search").click();
  await expect(page.locator("article")).toHaveCount(5, { timeout: 15000 });
  await page.goto(base + "/visualizer");
  const marks = page.locator(".plot circle");
  await page.getByText("Project vectors").click();
  await expect(marks).toHaveCount(500, { timeout: 20000 });
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(marks).toHaveCount(40, { timeout: 15000 });
  await page.getByRole("combobox", { name: "page size" }).selectOption("100");
  await page.getByRole("combobox", { name: "view" }).selectOption("3D");
  for (const method of ["PCA", "t-SNE", "UMAP"]) {
    await page.getByRole("combobox", { name: "method" }).selectOption(method);
    await page.getByText("Project vectors").click();
    await expect(page.getByRole("status")).toHaveText("Done", {
      timeout: 15000,
    });
    await expect(marks).toHaveCount(100);
    const cx = await marks.first().getAttribute("cx");
    await page.getByLabel("Yaw").fill("75");
    await expect(marks.first()).not.toHaveAttribute("cx", cx!);
    await marks.first().focus();
    await expect(page.locator("pre")).toBeVisible();
  }
  await page.goto(detail);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByText("Delete collection", { exact: true }).click();
  await expect(page).toHaveURL(base + "/collections");
});
