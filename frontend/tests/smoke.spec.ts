import { test, expect } from "@playwright/test";
test("index, retrieve and benchmark", async ({ page }) => {
  test.setTimeout(300000);
  page.setDefaultTimeout(10000);
  const base = process.env.UI_URL || "http://localhost:3000";
  const name = "Smoke " + Date.now();
  page.on("pageerror", (err) => console.error(err));
  await page.goto(base + "/collections");
  await page.getByLabel("name", { exact: true }).fill(name);
  await page.getByText("Create collection", { exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible({
    timeout: 180000,
  });
  const id = page.url().split("/").pop()!;
  await page.goto(base + "/documents");
  await page.getByRole("combobox", { name: "Collection" }).selectOption(id);
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "language.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Python generators yield values lazily."),
    });
  await expect(page.getByText("language.txt")).toBeVisible({ timeout: 30000 });
  await page.goto(base + "/search");
  await page.getByRole("combobox", { name: "Collection" }).selectOption(id);
  await page.getByLabel("Query", { exact: true }).fill("lazy python");
  await page.getByText("Run search").click();
  await expect(
    page.getByText("Python generators yield values lazily.", { exact: true }),
  ).toBeVisible();
  await page.goto(base + "/benchmarks");
  await page.getByText("Run benchmark").click();
  await expect(page.getByRole("status")).toHaveText("Done");
  await expect(page.getByText("p95 ms")).toBeVisible();
  await page.goto(base + "/dashboard");
  await expect(page.getByText("Online")).toBeVisible();
  if (process.env.SCREENSHOT)
    await page.screenshot({ path: process.env.SCREENSHOT, fullPage: true });
});
