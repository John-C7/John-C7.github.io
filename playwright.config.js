import { defineConfig, devices } from "@playwright/test";

const chrome = devices["Desktop Chrome"];
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.js",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: "http://127.0.0.1:4180", trace: "retain-on-failure" },
  webServer: { command: "node scripts/serve.mjs", port: 4180, reuseExistingServer: true },
  projects: [
    { name: "desktop", use: { ...chrome, viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { ...chrome, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } },
  ],
});
