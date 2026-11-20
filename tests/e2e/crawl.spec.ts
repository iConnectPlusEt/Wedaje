import { expect, test } from "@playwright/test";
import { crawl } from "../support/crawl";
import { login, newPage } from "./helpers";

test("no broken pages for visitors, customers, companions and the safety team", async ({ browser, baseURL }) => {
  const all: string[] = [];
  const visitor = await newPage(browser, baseURL!);
  const v = await crawl(visitor, ["/", "/companions", "/experiences", "/signup", "/signup?as=companion", "/login", "/forgot", "/safety", "/verification", "/privacy", "/about-the-job"]);
  all.push(...v.problems);

  const sara = await newPage(browser, baseURL!);
  await login(sara, "sara@wedaj.demo");
  all.push(...(await crawl(sara, ["/", "/dashboard", "/profile", "/companions"])).problems);

  const hanna = await newPage(browser, baseURL!);
  await login(hanna, "0911000001");
  all.push(...(await crawl(hanna, ["/dashboard", "/profile"], 30)).problems);

  const admin = await newPage(browser, baseURL!);
  await login(admin, "admin@wedaj.demo");
  all.push(...(await crawl(admin, ["/admin"], 25)).problems);

  // Amharic
  const am = await newPage(browser, baseURL!);
  await am.goto("/");
  await am.getByRole("button", { name: "አማርኛ" }).click();
  all.push(...(await crawl(am, ["/", "/companions", "/signup", "/experiences"], 25)).problems);

  expect(all).toEqual([]);
  expect(v.seen.length).toBeGreaterThan(15);
});
