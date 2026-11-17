// Post-deploy smoke test of the PUBLIC site (default: the Netlify demo) against the real Neon project.
//   LIVE_URL=https://your-site.example npx playwright test -c playwright.live.config.ts
// Needs .env.neon (to clean up the test rows it creates).
import { defineConfig, devices } from "@playwright/test";
import fs from "node:fs";

for (const line of fs.readFileSync(".env.neon", "utf8").split("\n")) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
}
const proxy = process.env.HTTPS_PROXY;

export default defineConfig({
  testDir: "./tests/live",
  timeout: 240_000,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.LIVE_URL ?? "https://wedaj-mvp-demo.netlify.app",
    trace: "off",
    ...devices["Pixel 5"],
    launchOptions: {
      executablePath: "/opt/pw-browsers/chromium",
      args: ["--no-sandbox"],
      ...(proxy ? { proxy: { server: proxy } } : {}),
    },
  },
});
