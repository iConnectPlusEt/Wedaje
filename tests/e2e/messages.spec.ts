import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { cameraPhoto, login, newPage } from "./helpers";

const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());

test.describe.serial("Find, message, then book (like RentAFriend)", () => {
  test("visitors see full profiles; Message asks them to sign up first", async ({ browser, baseURL }) => {
    const hanna = await db.user.findFirstOrThrow({ where: { phone: "0911000001" } });
    const v = await newPage(browser, baseURL!);
    await v.goto(`/companions/${hanna.id}`);
    await expect(v.getByTestId("bio")).toBeVisible();
    await expect(v.getByTestId("what-we-can-do")).toBeVisible();
    await v.getByTestId("message-btn-phone").click();
    await expect(v).toHaveURL(/\/signup\?next=/);
  });

  test("a member messages a companion, contact details are blocked, the companion replies, then they book", async ({ browser, baseURL }) => {
    const hannaId = (await db.user.findFirstOrThrow({ where: { phone: "0911000001" } })).id;
    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    await sara.goto(`/companions/${hannaId}`);
    await sara.getByTestId("message-btn-phone").click();
    await expect(sara).toHaveURL(/\/messages\/.+/);
    await sara.getByRole("button", { name: "Hi! Are you free this week?" }).click();
    await expect(sara.getByTestId("msg-mine")).toHaveCount(1);

    const box = sara.getByRole("textbox", { name: "Write a message…" });
    await box.fill("My number is 0911 223 344, call me");
    await sara.getByRole("button", { name: "Send", exact: true }).click();
    await expect(sara.getByTestId("thread-error")).toContainText("phone number");
    await expect(sara.getByTestId("msg-mine")).toHaveCount(1);

    const hanna = await newPage(browser, baseURL!);
    await login(hanna, "0911000001");
    await expect(hanna.getByTestId("unread-badge")).toHaveText("1");
    await hanna.getByTestId("tab-messages").click();
    await hanna.getByTestId("convo-row").filter({ hasText: "Sara" }).click();
    await expect(hanna.getByTestId("msg-theirs")).toContainText("Are you free this week?");
    await hanna.getByRole("textbox", { name: "Write a message…" }).fill("Yes! How about Tomoca in Piassa on Saturday at 10?");
    await hanna.getByRole("button", { name: "Send", exact: true }).click();
    await expect(hanna.getByTestId("msg-mine")).toHaveCount(1);
    await hanna.goto("/");
    await expect(hanna.getByTestId("unread-badge")).toHaveCount(0);

    // The reply arrives without reloading.
    await expect(sara.getByTestId("msg-theirs")).toContainText("Tomoca in Piassa", { timeout: 10_000 });
    await sara.getByTestId("thread-book").click();
    await expect(sara).toHaveURL(new RegExp(`/companions/${hannaId}#book`));
    await expect(sara.getByTestId("booking-stepper")).toBeVisible();
  });

  test("new members can message before their ID is checked, but are asked to verify to book", async ({ browser, baseURL }) => {
    const hannaId = (await db.user.findFirstOrThrow({ where: { phone: "0911000001" } })).id;
    const p = await newPage(browser, baseURL!);
    await p.goto(`/signup?next=/companions/${hannaId}`);
    await p.getByLabel("First name").fill("Meklit");
    await p.getByLabel(/phone number/i).fill(`0976${String(Math.floor(Math.random() * 900000) + 100000)}`);
    await p.getByLabel(/^password/i).fill("wedaj-demo-2026");
    await p.getByRole("button", { name: "Continue" }).click();
    const code = (await p.getByTestId("demo-code").innerText()).match(/\d{6}/)![0];
    await p.getByLabel(/6-digit code/i).fill(code);
    await p.getByRole("button", { name: "Continue" }).click();
    await expect(p).toHaveURL(new RegExp(`/companions/${hannaId}`)); // straight back to the profile, no ID step yet
    await p.getByTestId("message-btn-phone").click();
    await expect(p).toHaveURL(/\/messages\/.+/);
    await expect(p.getByText(/To book a meeting, verify your ID first/)).toBeVisible();
    await p.getByRole("textbox", { name: "Write a message…" }).fill("Hello, I'm new in Addis!");
    await p.getByRole("button", { name: "Send", exact: true }).click();
    await expect(p.getByTestId("msg-mine")).toContainText("new in Addis");
  });

  test("extra photos show once approved; a reported photo goes to the safety team, who can remove it", async ({ browser, baseURL }) => {
    const dawitId = (await db.user.findFirstOrThrow({ where: { phone: "0911000002" } })).id;
    const dawit = await newPage(browser, baseURL!);
    await login(dawit, "0911000002");
    await dawit.goto("/profile");
    await dawit.getByTestId("gallery-photo").setInputFiles({ name: "g.jpg", mimeType: "image/jpeg", buffer: await cameraPhoto() });
    await expect(dawit.getByText("Done. Tap to change.")).toBeVisible();
    await dawit.getByRole("button", { name: "Upload photo" }).click();
    await expect(dawit.getByText(/Photo added/)).toBeVisible();

    const sara0 = await newPage(browser, baseURL!);
    await sara0.goto(`/companions/${dawitId}`);
    await expect(sara0.getByTestId("photo-strip")).toHaveCount(0); // waiting for the safety team

    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin#gallery");
    await admin.getByTestId("gallery-row").filter({ hasText: "Dawit" }).getByRole("button", { name: "Approve" }).click();
    await expect(admin.getByText("Photo approved.")).toBeVisible();

    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    await sara.goto(`/companions/${dawitId}`);
    await expect(sara.getByTestId("photo-strip").locator("img")).toHaveCount(1);
    await sara.getByTestId("report-photo").click();
    await expect(sara.getByText(/safety team will look at this photo/)).toBeVisible();

    await admin.reload(); // same URL as before, so reload to see the report
    const row = admin.getByTestId("gallery-row").filter({ hasText: "Dawit" });
    await expect(row).toHaveCount(1);
    await row.getByRole("button", { name: "Remove" }).click();
    await expect(admin.getByTestId("gallery-row").filter({ hasText: "Dawit" })).toHaveCount(0);
    await sara.goto(`/companions/${dawitId}`);
    await expect(sara.getByTestId("photo-strip")).toHaveCount(0);
  });
});
