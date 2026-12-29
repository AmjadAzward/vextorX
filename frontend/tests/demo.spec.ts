import { expect, test } from "@playwright/test";
test("rank sample and custom passages in the browser", async ({ page }) => {
  test.setTimeout(120000);
  test.skip(
    !process.env.DEMO_URL,
    "Set DEMO_URL to the browser-only deployment.",
  );
  await page.goto(process.env.DEMO_URL || "http://localhost:3041");
  const search = page.getByRole("button", { name: "Run search" });
  await search.click();
  await expect(page.locator("article").first()).toContainText(
    "#1 · Python generators",
    { timeout: 90000 },
  );
  await page.getByText("Add a passage").click();
  await page
    .locator("textarea")
    .fill("Whales are marine mammals that breathe through blowholes.");
  await page.getByText("Add passage", { exact: true }).click();
  await page.getByLabel("Search query").fill("How do whales breathe?");
  await search.click();
  await expect(page.locator("article").first()).toContainText("#1 · Whales");
});
