import { defineConfig } from "@playwright/test";

/**
 * The demo gate. Locally it starts the web app's dev server; against a preview
 * deploy, set DEMO_URL. Browsers live in node_modules (PLAYWRIGHT_BROWSERS_PATH=0),
 * so nothing lands outside the project.
 */
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const url = process.env.DEMO_URL;

export default defineConfig({
  testDir: ".",
  testMatch: "demo.spec.ts",
  outputDir: "out/results",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [["list"]],
  use: {
    baseURL: url ?? "http://localhost:5173",
    viewport: { width: 1920, height: 1080 },
  },
  webServer: url
    ? undefined
    : {
        command: "npm --prefix ../web run dev -- --port 5173 --strictPort",
        url: "http://localhost:5173",
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
