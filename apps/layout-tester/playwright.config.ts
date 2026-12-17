import { defineConfig, devices } from "@playwright/test";

// `npm run e2e -w apps/layout-tester`: Chrome and Safari's engine (AC-35). Each test starts its own server.
export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env["CI"]),
  reporter: "list",
  use: { trace: "retain-on-failure" },
  projects: ["Desktop Chrome", "Desktop Safari"].map((device) => ({
    name: device === "Desktop Chrome" ? "chromium" : "webkit",
    use: { ...devices[device] },
  })),
});
