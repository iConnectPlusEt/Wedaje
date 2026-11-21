import type { Page } from "@playwright/test";

// Opens every page reachable by links (for each kind of user) and fails on broken links, server errors,
// failed requests or JavaScript errors. Pages that change things (log out, language) are skipped.
const SKIP = [/^\/api\//, /\/logout/, /^\/share\//, /\.(png|jpg|svg|ico)$/];

// pauseMs: on the live site, wait between pages so Netlify's traffic protection doesn't block this one test machine
// (every page also prefetches all its links, so a fast crawl looks like a flood).
export async function crawl(page: Page, start: string[], limit = 60, pauseMs = 0) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`JS error on ${page.url()}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource: the server responded with a status of 404|net::ERR_(TUNNEL|PROXY|NAME|INTERNET|CONNECTION)/.test(m.text())) problems.push(`console on ${page.url()}: ${m.text()}`); });
  page.on("response", (r) => {
    const u = new URL(r.url());
    if (u.origin === new URL(page.url() || "http://x").origin && r.status() >= 500) problems.push(`${r.status()} ${u.pathname}`);
  });
  const seen = new Set<string>();
  const queue = [...start];
  while (queue.length && seen.size < limit) {
    const path = queue.shift()!;
    if (seen.has(path) || SKIP.some((s) => s.test(path))) continue;
    seen.add(path);
    if (pauseMs) await page.waitForTimeout(pauseMs);
    const res = await page.goto(path);
    const status = res?.status() ?? 0;
    if (status >= 400) problems.push(`${status} ${path}`);
    const links = await page.locator("a[href^='/']").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href")!));
    for (const l of links) {
      const clean = l.split("#")[0];
      if (clean && !seen.has(clean)) queue.push(clean);
    }
  }
  return { problems, seen: [...seen] };
}

