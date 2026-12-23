import { defineConfig, devices } from "@playwright/test";

const PORT = 4173;
const address = `http://127.0.0.1:${PORT}`;

/** Tests the finished site: run `npm run build` first. */
export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: address, locale: "en-US" },
  webServer: { command: "node scripts/serve.mjs", env: { PORT: String(PORT) }, url: address, reuseExistingServer: !process.env.CI },
  projects: [
    // These use the installed Chrome.
    { name: "chrome", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" } },
    // These need `npx playwright install firefox webkit` once. WebKit is the engine of Safari.
    { name: "firefox", use: devices["Desktop Firefox"] },
    { name: "safari", use: devices["Desktop Safari"] },
    { name: "iphone", use: devices["iPhone 15"] },
  ],
});
