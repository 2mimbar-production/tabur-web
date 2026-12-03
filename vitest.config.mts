import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "tests/support/empty.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    environment: "node",
    globalSetup: ["tests/support/global-setup.ts"],
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/tabur_test",
      KH_WEBHOOK_SECRET: "rahasia-uji",
      TARAHUM_WEBHOOK_SECRET: "rahasia-tarahum-uji",
      MIDTRANS_KELAS_SERVER_KEY: "kunci-kelas-uji",
      MIDTRANS_TARAHUM_SERVER_KEY: "kunci-tarahum-uji",
      INTEGRATION_PAYMENTS: "mock",
      INTEGRATION_KURSI_HIKMAH: "mock",
      INTEGRATION_PUSH: "mock",
      DEMO_MODE: "true",
      NODE_ENV: "test",
    },
    fileParallelism: false,
    testTimeout: 20000,
  },
});
