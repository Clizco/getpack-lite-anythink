import { defineConfig } from "@playwright/test";

const port = 3100;

/**
 * `ui` replaces this app's own API in the browser, to reach every loading, empty and error state.
 * `live` touches the real Anythink project and only runs through `npm run test:live`.
 * Both use the locally installed Chrome, so no browser download is needed.
 */
export default defineConfig({
  outputDir: "test-results",
  reporter: "list",
  use: { baseURL: `http://localhost:${port}`, channel: "chrome", trace: "retain-on-failure" },
  projects: [
    { name: "ui", testDir: "tests/e2e" },
    {
      name: "live",
      testDir: "tests/live",
      use: { baseURL: "http://localhost:3000" },
      workers: 1,
    },
  ],
  webServer: process.env.LIVE
    ? { command: "npm run start", url: "http://localhost:3000", reuseExistingServer: true }
    : {
        command: `npm run start -- --port ${port}`,
        url: `http://localhost:${port}`,
        reuseExistingServer: false,
      },
});
