import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  workers: process.env.UI_URL ? 2 : 1,
  expect: { timeout: 15000 },
});
