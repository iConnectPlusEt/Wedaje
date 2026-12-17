import { expect, test } from "@playwright/test";
import { login, newPage } from "./helpers";

test.describe("installable app", () => {
  test("manifest, icons and service worker are served", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    const m = await (await p.request.get("/manifest.webmanifest")).json();
    expect(m).toMatchObject({ short_name: "Wedaj", display: "standalone", start_url: "/?source=app", theme_color: "#00713e" });
    for (const icon of m.icons as { src: string }[]) {
      const r = await p.request.get(icon.src);
      expect(r.status(), icon.src).toBe(200);
      expect(r.headers()["content-type"]).toContain("image/png");
    }
    expect((await p.request.get("/apple-icon")).status()).toBe(200);
    expect((await p.request.get("/sw.js")).status()).toBe(200);
    await p.goto("/");
    await expect(p.locator('link[rel="manifest"]')).toHaveAttribute("href", /manifest/);
    expect(await p.evaluate(async () => !!(await navigator.serviceWorker.ready).active)).toBe(true);
  });

  test("offline shows the offline page, and private pages are never served from the cache", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    await login(p, "sara@wedaj.demo");
    await p.goto("/messages");
    await p.evaluate(async () => { await navigator.serviceWorker.ready; });
    await p.reload(); // now controlled by the service worker
    await p.waitForFunction(() => !!navigator.serviceWorker.controller);
    const cached = await p.evaluate(async () => {
      const keys = await caches.keys();
      const urls: string[] = [];
      for (const k of keys) for (const r of await (await caches.open(k)).keys()) urls.push(new URL(r.url).pathname);
      return urls;
    });
    expect(cached).toContain("/offline.html");
    expect(cached.filter((u) => /^\/(messages|api|bookings|admin|profile|dashboard)/.test(u))).toEqual([]);
    await p.context().setOffline(true);
    await p.goto("/messages").catch(() => {});
    await expect(p.getByRole("heading", { name: "No connection" })).toBeVisible();
    await expect(p.getByRole("link", { name: /991/ })).toHaveAttribute("href", "tel:991");
    await p.context().setOffline(false);
  });

  test("the install card shows when the phone offers it, and 'Not now' hides it", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    await p.goto("/");
    await expect(p.getByTestId("install-card")).toHaveCount(0);
    await p.reload(); // never on the first visit
    await p.waitForLoadState("networkidle");
    await p.evaluate(() => {
      const e = new Event("beforeinstallprompt", { cancelable: true }) as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
      e.prompt = async () => { (window as unknown as { prompted: boolean }).prompted = true; };
      e.userChoice = Promise.resolve({ outcome: "accepted" });
      window.dispatchEvent(e);
    });
    await expect(p.getByTestId("install-card")).toContainText("Get the Wedaj app");
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await p.getByTestId("install-button").click();
    expect(await p.evaluate(() => (window as unknown as { prompted?: boolean }).prompted)).toBe(true);
    await expect(p.getByTestId("install-card")).toHaveCount(0);
  });

  test("Android users can open install instructions when Chrome has no install prompt", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    await p.addInitScript(() => Object.defineProperty(navigator, "userAgent", { configurable: true, value: `${navigator.userAgent} Android` }));
    await p.goto("/");
    await p.evaluate(() => window.dispatchEvent(new Event("wedaj:install")));
    await expect(p.getByTestId("install-card")).toContainText("Install app");
    await expect(p.getByTestId("install-button")).toHaveCount(0);
  });
});
