import { defineConfig } from "@playwright/test";

const PORT = 4173;
const IS_CI = process.env["CI"] !== undefined;

// the live site's server, which the site's CSP allows; the tests play its part
const API_URL = "https://api.cv-guider.goranjovic.dev";

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  fullyParallel: true,
  forbidOnly: IS_CI,
  // a shared machine can stall; one that passes the second time is reported as flaky
  retries: IS_CI ? 1 : 0,
  reporter: "list",
  timeout: 20_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: `http://localhost:${String(PORT)}`,
    // the Chrome that's installed, so there's no browser to download; it also shows PDFs
    channel: "chrome",
    actionTimeout: 5_000,
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "sample", testMatch: "sample.setup.ts" },
    {
      name: "desktop",
      use: { viewport: { width: 1280, height: 800 } },
      dependencies: ["sample"],
    },
    {
      name: "phone",
      use: { viewport: { width: 360, height: 740 } },
      dependencies: ["sample"],
    },
  ],
  webServer: {
    // the preview serves the same headers as the live site, its CSP among them
    command: `npm run build && npm run preview -w @cv-guider/web -- --port ${String(PORT)} --strictPort`,
    cwd: "..",
    env: { VITE_API_URL: API_URL },
    port: PORT,
    reuseExistingServer: false,
  },
});
