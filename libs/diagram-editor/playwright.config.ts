import { defineConfig, devices } from "@playwright/test";

const URL = "http://127.0.0.1:5187";

// `npm run e2e -w libs/diagram-editor`: Chrome and Safari's engine (AC-35).
export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env["CI"]),
  reporter: "list",
  use: { baseURL: URL, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: { command: "vite --config e2e/vite.config.ts", url: URL },
});
