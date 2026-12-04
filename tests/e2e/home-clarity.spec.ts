import { expect, test } from "@playwright/test";
import { db } from "../../src/lib/db";
import { newPage } from "./helpers";

test.describe.serial("home page: people first; explanations on How it works", () => {
  test("home shows a short title, then search, then people in a 2-column grid; no story on home", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    await p.goto("/");
    await expect(p.getByRole("heading", { level: 1 })).toHaveText("Find your person in Addis");
    const search = await p.getByTestId("home-search").boundingBox();
    const people = await p.getByTestId("home-companions").boundingBox();
    expect(search!.y).toBeLessThan(people!.y);
    expect(people!.y).toBeLessThan(851); // the people start on the first phone screen
    const tiles = p.getByTestId("home-companions").locator("[data-testid^=companion-]");
    await expect(tiles.first()).toBeVisible();
    const [a, b] = [await tiles.nth(0).boundingBox(), await tiles.nth(1).boundingBox()];
    expect(Math.abs(a!.y - b!.y)).toBeLessThan(2); // side by side
    await tiles.first().click();
    await expect(p).toHaveURL(/\/companions\/[^/?]+$/);
    await expect(p.getByTestId("profile-facts")).toContainText("ID verified");
    await p.goBack();
    await expect(p.getByTestId("home-story")).toHaveCount(0);
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await p.screenshot({ path: "test-results/shots/people-first-en.png" });

    await p.getByTestId("how-link").click();
    await expect(p).toHaveURL(/\/how-it-works$/);
    await expect(p.getByRole("heading", { level: 1 })).toHaveText("How Wedaj works");
    await expect(p.getByTestId("how-it-works")).toContainText("Meet at a public café");
    await expect(p.locator("a[data-testid^=example-]")).toHaveCount(6);
    await expect(p.getByTestId("example-GUIDE")).toContainText(/from .*ETB/);
    await expect(p.getByTestId("is-isnt")).toContainText("Not dating");
    await expect(p.getByTestId("home-story").locator("ol > li")).toHaveCount(6);
    await expect(p.getByTestId("story-money")).toContainText("1,500 ETB");
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await p.screenshot({ path: "test-results/shots/how-en.png", fullPage: true });

    await p.goto("/");
    await p.getByRole("button", { name: "አማርኛ" }).click();
    await expect(p.getByRole("heading", { level: 1 })).toHaveText("በአዲስ አበባ ወዳጅዎን ያግኙ");
    await expect(p.getByTestId("how-link")).toContainText("እንዴት");
    await p.screenshot({ path: "test-results/shots/people-first-am.png" });
    await p.goto("/how-it-works");
    await expect(p.getByTestId("home-story")).toContainText("ምሳሌ");
    await expect(p.getByTestId("example-GUIDE")).toContainText("ብር");
  });

  test("with nobody listed yet, home shows the examples and the request button", async ({ browser, baseURL }) => {
    const ids = (await db.companionProfile.findMany({ where: { available: true }, select: { id: true } })).map((x) => x.id);
    await db.companionProfile.updateMany({ where: { id: { in: ids } }, data: { available: false } });
    try {
      const p = await newPage(browser, baseURL!);
      await p.goto("/");
      const empty = p.getByTestId("no-companions");
      await expect(empty).toContainText("joining now");
      await expect(empty.locator("a[data-testid^=example-]")).toHaveCount(6);
      await expect(empty.getByTestId("concierge-link")).toHaveAttribute("href", "/request");
      await empty.getByTestId("example-GUIDE").click();
      await expect(p).toHaveURL(/\/request\?activity=GUIDE/);
    } finally {
      await db.companionProfile.updateMany({ where: { id: { in: ids } }, data: { available: true } });
    }
  });
});
