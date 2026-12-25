import { defineConfig, devices } from "@playwright/test";

/**
 * Uji end-to-end (Playwright) untuk alur kritis TerasUsaha.
 *
 * - Butuh browser Chromium: `npx playwright install chromium` (sekali saja).
 * - Bila server sudah berjalan di http://localhost:3000, server itu dipakai ulang.
 * - Arahkan ke server lain dengan env PLAYWRIGHT_BASE_URL.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL || "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: "npm run dev",
        url: "http://localhost:3000/api/health",
        reuseExistingServer: true,
        timeout: 120_000,
      },
});
