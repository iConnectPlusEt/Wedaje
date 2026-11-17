// Browser tests of the real app running against a real Neon project (Postgres, Realtime, Object Storage, Functions, AI Gateway).
//   npm run test:neon     (needs .env.neon from `neon deploy`; uses the Postgres Prisma client, then restores SQLite)
import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";

function loadEnv(file: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m) out[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
  return out;
}
const neonEnv = loadEnv(".env.neon");
Object.assign(process.env, neonEnv); // the test process talks to the same Neon project (cleanup, assertions)
const PORT = 3101;
const proxy = process.env.HTTPS_PROXY;

export default defineConfig({
  testDir: "./tests/neon",
  timeout: 300_000,
  workers: 1,
  fullyParallel: false,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    ...devices["Pixel 5"],
    launchOptions: {
      executablePath: "/opt/pw-browsers/chromium",
      args: ["--no-sandbox"],
      // Sandboxes that reach the internet only through an HTTPS proxy: the browser needs it for Neon's WebSocket host.
      ...(proxy ? { proxy: { server: proxy, bypass: "localhost,127.0.0.1" } } : {}),
    },
  },
  webServer: {
    command: `npx prisma generate --schema prisma/schema.postgres.prisma && npm run build && npx next start -p ${PORT}`,
    env: { ...(process.env as Record<string, string>), ...neonEnv, SESSION_SECRET: "neon-test-secret-neon-test-secret-12345", DEMO_MODE: "true" },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 300_000,
  },
});
