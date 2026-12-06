import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);

/** Simulator satu siklus kelas (docs/temuan-simulasi.md). Satu tes panjang, data demo bersih. */
export default defineConfig({
  testDir: "tests/simulasi",
  timeout: 15 * 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: "list",
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    ...devices["Desktop Chrome"],
    ...(process.env.CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.CHROMIUM_PATH } } : {}),
  },
  webServer: {
    command: `pnpm start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
    env: { DEMO_MODE: "true", APP_URL: `http://localhost:${PORT}` },
  },
});
