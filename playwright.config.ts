import binary from "@sparticuz/chromium";
import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/browser",
  timeout: 120000,
  workers: 1,
  use: {
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH, args: binary.args }
      : undefined,
    baseURL: "http://localhost:5173",
    viewport: { width: 960, height: 600 },
    screenshot: "only-on-failure",
  },
  reporter: [
    ["list"],
    ...(process.env.GITHUB_ACTIONS ? [["github"] as ["github"]] : []),
    ["json", { outputFile: "artifacts/browser-results.json" }],
  ],
  webServer: {
    command: "npm run dev -- --host 0.0.0.0",
    url: "http://localhost:5173",
    reuseExistingServer: true,
  },
});
