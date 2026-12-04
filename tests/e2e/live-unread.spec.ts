import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { login, newPage } from "./helpers";

const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());

test("a new message shows a pop-up and a badge without reloading the page", async ({ browser, baseURL }) => {
  test.setTimeout(90_000);
  const dawitId = (await db.user.findFirstOrThrow({ where: { phone: "0911000002" } })).id;

  // Dawit is just looking at the home page.
  const dawit = await newPage(browser, baseURL!);
  await login(dawit, "0911000002");
  await dawit.goto("/");
  await expect(dawit.getByTestId("unread-badge")).toHaveCount(0);

  // Michael writes to him.
  const michael = await newPage(browser, baseURL!);
  await login(michael, "michael@wedaj.demo");
  await michael.goto(`/companions/${dawitId}`);
  await michael.getByTestId("message-btn-phone").click();
  await expect(michael).toHaveURL(/\/messages\/.+/);
  const chat = new URL(michael.url()).pathname;
  await michael.getByRole("textbox", { name: "Write a message…" }).fill("Hello Dawit, are you free on Sunday?");
  await michael.getByRole("button", { name: "Send", exact: true }).click();
  await expect(michael.getByTestId("msg-mine")).toHaveCount(1);

  // Within one check (15 s) Dawit sees who wrote, never the text, and the badge, with no reload.
  const pop = dawit.getByTestId("message-popup");
  await expect(pop).toContainText("New message from Michael", { timeout: 20_000 });
  await expect(pop).not.toContainText("Sunday");
  await expect(dawit.getByTestId("unread-badge")).toHaveText("1");
  await expect(dawit).toHaveTitle(/^\(1\) /);

  await pop.getByRole("link", { name: "Open" }).click();
  await expect(dawit).toHaveURL(new RegExp(`${chat}$`));
  await expect(dawit.getByTestId("msg-theirs")).toContainText("free on Sunday");
  await expect(pop).toHaveCount(0);
  await dawit.goto("/");
  await expect(dawit.getByTestId("unread-badge")).toHaveCount(0);
});
