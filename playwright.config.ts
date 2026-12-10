import { chromium, defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const DB = "file:./e2e.db";
const CHROMIUM = process.env.E2E_CHROMIUM_EXECUTABLE_PATH ?? (process.platform === "win32" ? chromium.executablePath() : "/opt/pw-browsers/chromium");

// Tests and the server share one throwaway SQLite database that is rebuilt on every run.
process.env.DATABASE_URL = DB;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 120_000,
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    ...devices["Pixel 5"],
    launchOptions: { executablePath: CHROMIUM, ...(process.platform === "win32" ? {} : { args: ["--no-sandbox"] }) },
    permissions: ["geolocation"],
    geolocation: { latitude: 9.0192, longitude: 38.7525 },
  },
  webServer: {
    command: [
      "node scripts/clean-e2e-db.mjs",
      "npx prisma migrate deploy",
      "npx tsx prisma/seed.ts",
      `npx next start -p ${PORT}`,
    ].join(" && "),
    env: { DATABASE_URL: DB, DEMO_MODE: "true", PROFILE_PHOTO_REQUIRED: "false", ADMIN_ACCOUNTS: "0911 000 004", SESSION_SECRET: "e2e-secret-e2e-secret-e2e-secret-1234", TELEGRAM_FAKE: "true", PUSH_FAKE: "true" },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
