import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { login } from "./helpers";

const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());

// Small Android phone. Nothing may scroll sideways, and every screen is captured for a visual check.
async function phone(browser: import("@playwright/test").Browser, baseURL: string): Promise<Page> {
  const ctx = await browser.newContext({ baseURL, viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  return ctx.newPage();
}

async function fits(page: Page, path: string, shot: string) {
  await page.goto(path);
  const over = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    // Items inside a strip that scrolls sideways on purpose (activity chips, photos) are fine.
    const scrollsSideways = (el: Element) => {
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const o = getComputedStyle(a).overflowX;
        if (o === "auto" || o === "scroll") return true;
      }
      return false;
    };
    return [...document.querySelectorAll("body *")]
      .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > vw + 1 && !el.closest(".leaflet-container") && !scrollsSideways(el); })
      .slice(0, 5).map((el) => `${el.tagName.toLowerCase()}.${String((el as HTMLElement).className).slice(0, 60)}`);
  });
  await page.screenshot({ path: `test-results/fit/${shot}.png`, fullPage: true });
  expect(over, `${path} is wider than the phone`).toEqual([]);
}

test("every main screen fits a 360 px phone", async ({ browser, baseURL }) => {
  const hanna = await db.user.findFirstOrThrow({ where: { phone: "0911000001" } });
  const visitor = await phone(browser, baseURL!);
  for (const [p, n] of [["/", "home"], ["/companions", "browse"], ["/experiences", "experiences"], [`/companions/${hanna.id}`, "profile-public"], ["/signup", "signup"], ["/signup?as=companion", "signup-companion"], ["/login", "login"], ["/safety", "safety"], ["/verification", "verification"]]) await fits(visitor, p, n);

  const sara = await phone(browser, baseURL!);
  await login(sara, "sara@wedaj.demo");
  for (const [p, n] of [[`/companions/${hanna.id}`, "profile-member"], ["/dashboard", "dash-customer"], ["/profile", "edit-customer"], ["/photo", "photo"]]) await fits(sara, p, n);

  const me = await phone(browser, baseURL!);
  await login(me, "0911000001");
  for (const [p, n] of [["/dashboard", "dash-companion"], ["/profile", "edit-companion"]]) await fits(me, p, n);
  const booking = await db.booking.findFirst({ where: { companionId: hanna.id } });
  if (booking) await fits(me, `/bookings/${booking.id}`, "booking");

  const admin = await phone(browser, baseURL!);
  await login(admin, "admin@wedaj.demo");
  await fits(admin, "/admin", "admin");
});
