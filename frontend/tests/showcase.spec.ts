import { test, expect } from "@playwright/test";
test("public sample stays separate from private workspaces", async ({
  page,
  request,
}) => {
  const origin = process.env.SHOWCASE_URL;
  test.skip(!origin, "Requires a seeded showcase");
  test.setTimeout(120000);
  await page.goto(origin + "/showcase");
  await expect(page.locator(".network g")).toHaveCount(12, { timeout: 65000 });
  for (const [question, title] of [
    ["How long", "Solar station"],
    ["What happened", "Reef camera"],
    ["How many", "Turtle patrol"],
    ["When is", "Harbour noise"],
  ]) {
    await page.getByRole("button", { name: new RegExp(question) }).click();
    await expect(page.locator("article").first()).toContainText(
      title + ".txt",
      { timeout: 30000 },
    );
  }
  await page.locator("article").first().getByText("Why this result?").click();
  await expect(page.getByText(/Semantic rank/).first()).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("vectorx.workspace")),
  ).toBeNull();
  const url = origin + "/api/showcase";
  expect(
    (
      await request.post(url, { data: { query: "test", collection_id: 2 } })
    ).status(),
  ).toBe(400);
  expect((await request.delete(url)).status()).toBe(405);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
