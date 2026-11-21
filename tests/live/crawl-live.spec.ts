import { expect, test } from "@playwright/test";
import { newPage } from "../e2e/helpers";
import { crawl } from "../support/crawl";

// Read-only: opens every public page of the live site in English and Amharic and fails on any error.
test.setTimeout(900_000);
test("live site: no broken public pages", async ({ browser, baseURL }) => {
  const visitor = await newPage(browser, baseURL!);
  const en = await crawl(visitor, ["/", "/companions", "/experiences", "/signup", "/signup?as=companion", "/login", "/forgot", "/safety", "/verification", "/privacy"], 50, 4000);
  const am = await newPage(browser, baseURL!);
  await am.goto("/");
  await am.getByRole("button", { name: "አማርኛ" }).click();
  const amh = await crawl(am, ["/", "/companions", "/experiences", "/signup"], 25, 4000);
  console.log(`crawl: ${en.seen.length} pages in English, ${amh.seen.length} in Amharic`);
  expect([...en.problems, ...amh.problems]).toEqual([]);
});
