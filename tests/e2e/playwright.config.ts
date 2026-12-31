import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

const here = fileURLToPath(new URL(".", import.meta.url));

// Local browser download lives in the repo (see root .gitignore) so the
// sandbox can hold it; CI installs browsers via `playwright install`.
const localBrowsers = resolve(here, "../../.ms-playwright");
if (existsSync(localBrowsers) && !process.env.PLAYWRIGHT_BROWSERS_PATH) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = localBrowsers;
}

export default defineConfig({
  testDir: ".",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],
  use: {
    baseURL: "http://localhost:3000",
  },
  projects: [
    { name: "desktop chromium", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile chromium", use: { viewport: { width: 390, height: 844 } } },
  ],
  // On Linux/macOS (CI) Playwright may spawn the server itself. On Windows
  // tearing down a spawned server hangs the runner, so `npm test` there
  // goes through the pretest script (ensure-server.mjs) instead.
  webServer:
    process.platform === "win32"
      ? undefined
      : {
          command: "npm run start",
          cwd: resolve(here, "../../src/web"),
          url: "http://localhost:3000",
          reuseExistingServer: true,
          timeout: 60_000,
        },
});