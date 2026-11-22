import { expect, test } from "@playwright/test";
import { newPage } from "./helpers";

test("the home page says plainly what Wedaj is, with real examples and prices", async ({ browser, baseURL }) => {
  const p = await newPage(browser, baseURL!);
  await p.goto("/");
  await expect(p.getByRole("heading", { level: 1 })).toHaveText("Hire a local friend in Addis, by the hour.");
  const ex = p.getByTestId("home-examples");
  await expect(ex.locator("a[data-testid^=example-]")).toHaveCount(6);
  await expect(p.getByTestId("example-GUIDE")).toContainText("Show me Merkato");
  await expect(p.getByTestId("example-GUIDE")).toContainText(/from .*ETB/);
  await expect(p.getByTestId("is-isnt")).toContainText("Not dating");
  expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await p.screenshot({ path: "test-results/shots/clear-home-en.png" });
  await p.getByTestId("example-GUIDE").click();
  await expect(p).toHaveURL(/\/companions\?category=GUIDE|\/request\?activity=GUIDE/);

  await p.goto("/");
  await p.getByRole("button", { name: "አማርኛ" }).click();
  await expect(p.getByRole("heading", { level: 1 })).toHaveText("በአዲስ አበባ ወዳጅ በሰዓት ይቅጠሩ።");
  await expect(p.getByTestId("example-GUIDE")).toContainText("ብር");
  expect(await p.locator("main").innerText()).not.toContain("አጋሮች");
  await p.screenshot({ path: "test-results/shots/clear-home-am.png" });
});
