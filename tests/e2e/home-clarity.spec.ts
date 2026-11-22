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
  const story = p.getByTestId("home-story");
  await expect(story).toContainText("Example");
  await expect(story.locator("ol > li")).toHaveCount(6);
  await expect(p.getByTestId("story-money")).toContainText("1,500 ETB");
  await story.screenshot({ path: "test-results/shots/story-en.png" });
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
  await expect(p.getByTestId("home-story")).toContainText("ምሳሌ");
  await p.getByTestId("home-story").screenshot({ path: "test-results/shots/story-am.png" });
});
