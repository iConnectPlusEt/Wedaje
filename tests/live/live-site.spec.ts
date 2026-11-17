import { expect, test, type Page } from "@playwright/test";
import { db } from "../../src/lib/db";
import { PNG, addisSlot, login, newPage } from "../e2e/helpers";

const created = { bookingIds: [] as string[], phones: [] as string[] };
let bookingId = "";

test.afterAll(async () => {
  for (const id of created.bookingIds) {
    await db.message.deleteMany({ where: { bookingId: id } });
    await db.safetyAlert.deleteMany({ where: { bookingId: id } });
    await db.payment.deleteMany({ where: { bookingId: id } });
    await db.booking.deleteMany({ where: { id } });
  }
  for (const phone of created.phones) {
    const u = await db.user.findUnique({ where: { phone } });
    if (u) {
      await db.verification.deleteMany({ where: { userId: u.id } });
      await db.user.delete({ where: { id: u.id } });
    }
  }
  console.log(`cleanup: ${created.bookingIds.length} test bookings and ${created.phones.length} test users removed from the live database`);
  await db.$disconnect();
});

async function bookHanna(customer: Page) {
  await customer.goto("/companions");
  await customer.getByTestId("companion-Hanna").click();
  await customer.waitForURL(/\/companions\/[^/?]+$/);
  await customer.locator("select#category").waitFor();
  await customer.getByLabel("Service").selectOption("COFFEE");
  await customer.getByLabel("Safe Venue").selectOption({ label: "Buna Bet Bole (Bole)" });
  await customer.getByLabel(/date and start time/i).fill(addisSlot(3, 14));
  await customer.getByLabel("Hours").fill("2");
  await customer.getByRole("button", { name: "Send request" }).click();
  await expect(customer.getByText(/Request sent/)).toBeVisible({ timeout: 45000 });
  return customer.url().split("/bookings/")[1].split("?")[0];
}

test.describe.serial("Public site on Neon", () => {
  test("a booking is saved and survives across page loads (this failed before Neon)", async ({ browser, baseURL }) => {
    const customer = await newPage(browser, baseURL!);
    const companion = await newPage(browser, baseURL!);
    await login(customer, "sara@wedaj.demo");
    await login(companion, "0911000001");
    bookingId = await bookHanna(customer);
    created.bookingIds.push(bookingId);
    await expect(customer.getByTestId("booking-summary")).toContainText("1,450 ETB"); // the booking page loads after the redirect
    await companion.goto(`/bookings/${bookingId}`);
    await companion.getByRole("button", { name: "Accept" }).click();
    await expect(companion.getByText("Accepted: pay to confirm")).toBeVisible({ timeout: 60000 });
    await customer.goto(`/bookings/${bookingId}`);
    await customer.getByRole("button", { name: /Pay now/ }).click();
    await expect(customer.getByText(/Payment received and held/)).toBeVisible({ timeout: 45000 });
    const pay = await db.payment.findUniqueOrThrow({ where: { bookingId } });
    expect(pay.status).toBe("HELD");
    console.log(`booking ${bookingId}: requested, accepted, paid and held (${pay.amount} ETB) on the public site`);
  });

  test("live chat works between two phones, and phone numbers are blocked", async ({ browser, baseURL }) => {
    const customer = await newPage(browser, baseURL!);
    const companion = await newPage(browser, baseURL!);
    await login(customer, "sara@wedaj.demo");
    await login(companion, "0911000001");
    await customer.goto(`/bookings/${bookingId}`);
    await companion.goto(`/bookings/${bookingId}`);
    await expect(customer.getByTestId("chat")).toHaveAttribute("data-live", "true", { timeout: 45000 });
    await expect(companion.getByTestId("chat")).toHaveAttribute("data-live", "true", { timeout: 45000 });
    const chat = customer.getByTestId("chat");
    const t0 = Date.now();
    await chat.getByLabel("Message").fill("Hello from the live site, see you at Buna Bet");
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(companion.getByTestId("chat").getByText("Hello from the live site, see you at Buna Bet")).toBeVisible({ timeout: 4000 });
    console.log(`chat: live connection on both phones, message arrived ${Date.now() - t0} ms after sending`);
    await chat.getByLabel("Message").fill("call me 0911 234 567");
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(customer.getByTestId("chat-warning")).toContainText(/phone number/i);
    await companion.waitForTimeout(2500);
    await expect(companion.getByText(/0911/)).toHaveCount(0);
  });

  test("an ID photo uploaded on the public site is stored privately and shown to the admin", async ({ browser, baseURL }) => {
    const phone = `0975${String(Math.floor(Math.random() * 900000) + 100000)}`;
    created.phones.push(phone);
    const person = await newPage(browser, baseURL!);
    await person.goto("/signup");
    await person.getByLabel("First name").fill("Livetest");
    await person.getByLabel(/phone number or email/i).fill(phone);
    await person.getByLabel(/^password/i).fill("wedaj-demo-2026");
    await person.getByRole("button", { name: "Continue" }).click();
    const code = (await person.getByTestId("demo-code").innerText()).match(/\d{6}/)![0];
    await person.getByLabel(/6-digit code/i).fill(code);
    await person.getByRole("button", { name: "Continue" }).click();
    await expect(person).toHaveURL(/verify/);
    await person.getByLabel("Photo of your ID").setInputFiles({ name: "id.png", mimeType: "image/png", buffer: PNG });
    await person.getByLabel("A selfie taken now").setInputFiles({ name: "selfie.png", mimeType: "image/png", buffer: PNG });
    await person.getByRole("button", { name: "Submit for review" }).click();
    await expect(person.getByTestId("verify-pending")).toBeVisible({ timeout: 45000 });
    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin");
    const row = admin.getByTestId("verification-row").filter({ hasText: "Livetest" });
    await expect(row).toBeVisible();
    const href = await row.getByRole("link", { name: "ID photo" }).getAttribute("href");
    const before = await admin.request.get(href!);
    expect(before.status()).toBe(200);
    expect(Buffer.compare(await before.body(), PNG)).toBe(0);
    await row.getByRole("button", { name: "Approve" }).click();
    await expect(admin.getByTestId("verification-row").filter({ hasText: "Livetest" })).toHaveCount(0, { timeout: 45000 });
    expect((await admin.request.get(href!)).status()).toBe(404);
    console.log("storage: ID photo uploaded, shown to the admin from the private bucket, and deleted after approval");
  });
});
