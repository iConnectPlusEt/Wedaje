import { expect, test, type Page } from "@playwright/test";
import { db } from "../../src/lib/db";
import { addisSlot, cameraPhoto, bookViaSteps, login, newPage, fillIdDetails } from "../e2e/helpers";
import { FIXTURE_PASSWORD, makeFixtures } from "../support/fixtures";

const created = { bookingIds: [] as string[], phones: [] as string[] };
// The database has no demo accounts: the test creates its own temporary people and venue and removes them at the end.
const fx = makeFixtures(db);
let sara: Awaited<ReturnType<typeof fx.user>>;
let hanna: Awaited<ReturnType<typeof fx.user>>;
let admin: Awaited<ReturnType<typeof fx.user>>;
let venue: Awaited<ReturnType<typeof fx.venue>>;
let bookingId = "";
const asUser = (page: Page, u: { email: string }) => login(page, u.email, FIXTURE_PASSWORD);

test.beforeAll(async () => {
  sara = await fx.user({ name: "Fixture Customer" });
  hanna = await fx.user({ name: "Fixture Hanna", role: "COMPANION", rate: 600 });
  admin = await fx.user({ name: "Fixture Admin", role: "ADMIN" });
  venue = await fx.venue();
});

test.afterAll(async () => {
  const signedUp = await db.user.findMany({ where: { phone: { in: created.phones } }, select: { id: true } });
  await fx.cleanup(signedUp.map((u) => u.id));
  const left = await db.user.count({ where: { OR: [{ id: { startsWith: "fx_" } }, { phone: { in: created.phones } }] } });
  console.log(`cleanup: temporary people, venue and bookings removed, ${left} test users left`);
  await db.$disconnect();
});

async function bookHanna(customer: Page) {
  await customer.goto("/companions");
  await customer.getByTestId("companion-Fixture Hanna").click();
  await customer.waitForURL(/\/companions\/[^/?]+$/);
  await bookViaSteps(customer, { activity: /Coffee and conversation/, slot: addisSlot(3, 14), hours: 2, place: venue.name });
  await expect(customer.getByText(/Request sent/)).toBeVisible({ timeout: 30000 });
  return customer.url().split("/bookings/")[1].split("?")[0];
}

test.describe.serial("Wedaj on Neon: every wired service through the running app", () => {
  test("Postgres: login, browse, book, accept and pay, all stored in Neon", async ({ browser, baseURL }) => {
    const customer = await newPage(browser, baseURL!);
    const companion = await newPage(browser, baseURL!);
    await asUser(customer, sara);
    await asUser(companion, hanna);
    bookingId = await bookHanna(customer);
    created.bookingIds.push(bookingId);
    await companion.goto(`/bookings/${bookingId}`);
    await companion.getByLabel(/strictly platonic/).check();
    await companion.getByRole("button", { name: "Accept" }).click();
    await expect(companion.getByRole("button", { name: "Accept" })).toHaveCount(0, { timeout: 45000 });
    await expect(companion.getByText("Accepted: pay to confirm")).toBeVisible({ timeout: 60000 });
    await customer.goto(`/bookings/${bookingId}`);
    await customer.getByRole("button", { name: /Pay now/ }).click();
    await expect(customer.getByText(/Payment received and held/)).toBeVisible({ timeout: 30000 });
    const pay = await db.payment.findUniqueOrThrow({ where: { bookingId } });
    expect(pay.status).toBe("HELD");
    expect(pay.amount).toBe(1450);
    console.log(`postgres: booking ${bookingId} stored in Neon, payment ${pay.amount} ETB ${pay.status}`);
  });

  test("Realtime: chat messages arrive instantly in the other browser, blocked ones never do", async ({ browser, baseURL }) => {
    const customer = await newPage(browser, baseURL!);
    const companion = await newPage(browser, baseURL!);
    await asUser(customer, sara);
    await asUser(companion, hanna);
    await customer.goto(`/bookings/${bookingId}`);
    await companion.goto(`/bookings/${bookingId}`);
    // Both chats must be on the live connection, not the 3-second polling fallback.
    await expect(customer.getByTestId("chat")).toHaveAttribute("data-live", "true", { timeout: 30000 });
    await expect(companion.getByTestId("chat")).toHaveAttribute("data-live", "true", { timeout: 30000 });

    const chat = customer.getByTestId("chat");
    const t0 = Date.now();
    await chat.getByLabel("Message").fill("Hello from Sara, see you at the cafe");
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(companion.getByTestId("chat").getByText("Hello from Sara, see you at the cafe")).toBeVisible({ timeout: 2500 });
    console.log(`realtime: message appeared in the other browser ${Date.now() - t0} ms after sending (polling would take up to 3000 ms)`);

    await chat.getByLabel("Message").fill("call me 0911 234 567");
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(customer.getByTestId("chat-warning")).toContainText(/phone number/i);
    await companion.waitForTimeout(2500);
    await expect(companion.getByText(/0911/)).toHaveCount(0);
    expect(await db.message.count({ where: { bookingId, blocked: true } })).toBe(1);
  });

  test("AI Gateway: a risky message still goes through (fails open) and is flagged when the gateway is usable", async ({ browser, baseURL }) => {
    const customer = await newPage(browser, baseURL!);
    const companion = await newPage(browser, baseURL!);
    await asUser(customer, sara);
    await asUser(companion, hanna);
    await customer.goto(`/bookings/${bookingId}`);
    await companion.goto(`/bookings/${bookingId}`);
    // Deliberately avoids every keyword of the plain contact filter, so a flag can only come from the AI.
    const text = "I can give you double if you just come alone after dark and tell nobody";
    const chat = customer.getByTestId("chat");
    await chat.getByLabel("Message").fill(text);
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(companion.getByTestId("chat").getByText(text)).toBeVisible({ timeout: 20000 });
    const row = await db.message.findFirstOrThrow({ where: { bookingId, text } });
    const models = (await (await fetch(`${process.env.NEON_AI_GATEWAY_BASE_URL}/v1/models`, { headers: { Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}` } })).json()) as { data?: { enabled?: boolean }[] };
    const enabled = (models.data ?? []).filter((m) => m.enabled !== false).length;
    if (enabled === 0) {
      test.info().annotations.push({ type: "BLOCKED", description: "AI flagging not provable: the Neon account has no AI Gateway credits (paid_plan_required)" });
      console.log(`ai-gateway: message delivered (fail-open), flagged=${row.flagged}. BLOCKED: no AI Gateway credits, so AI flagging could not be tested end to end`);
      expect(row.flagged).toBe(false);
    } else {
      expect(row.flagged).toBe(true);
      console.log("ai-gateway: risky message was flagged for the safety team");
    }
  });

  test("Object Storage: an ID photo uploaded in the app lands in the private bucket, is shown to the admin, then deleted", async ({ browser, baseURL }) => {
    const phone = `0976${String(Math.floor(Math.random() * 900000) + 100000)}`;
    created.phones.push(phone);
    const person = await newPage(browser, baseURL!);
    await person.goto("/signup");
    await person.getByLabel("First name").fill("Neontest");
    await person.getByLabel(/phone number/i).fill(phone);
    await person.getByLabel(/^password/i).fill("wedaj-demo-2026");
    await person.getByRole("button", { name: "Continue" }).click();
    const code = (await person.getByTestId("demo-code").innerText()).match(/\d{6}/)![0];
    await person.getByLabel(/6-digit code/i).fill(code);
    await person.getByRole("button", { name: "Continue" }).click();
    await expect(person.getByTestId("flash")).toContainText("Welcome to Wedaj");
    await person.goto("/verify");
    // A real phone-camera photo (about 3 MB): it is shrunk in the browser before upload.
    const photo = await cameraPhoto();
    await person.getByTestId("id-photo").setInputFiles({ name: "IMG_1.jpg", mimeType: "image/jpeg", buffer: photo });
    await person.getByTestId("selfie-photo").setInputFiles({ name: "IMG_2.jpg", mimeType: "image/jpeg", buffer: photo });
    await expect(person.getByText("Done. Tap to change.")).toHaveCount(2);
    await person.getByRole("radio", { name: "Woman" }).check();
    await fillIdDetails(person);
    await person.getByRole("button", { name: "Send for checking" }).click();
    await expect(person.getByTestId("verify-pending")).toBeVisible({ timeout: 30000 });

    const adminPage = await newPage(browser, baseURL!);
    await asUser(adminPage, admin);
    await adminPage.goto("/admin");
    const row = adminPage.getByTestId("verification-row").filter({ hasText: "Neontest" });
    await expect(row).toBeVisible();
    const href = await row.getByTestId("id-compare").locator("a").nth(2).getAttribute("href");
    const before = await adminPage.request.get(href!);
    expect(before.status()).toBe(200);
    expect(before.headers()["content-type"]).toBe("image/png");
    const served = await before.body();
    expect(served.subarray(0, 3).toString("hex")).toBe("ffd8ff"); // a JPEG
    expect(served.length).toBeLessThan(1_000_000); // shrunk on the phone before upload
    await row.getByRole("button", { name: "Approve" }).click();
    await expect(adminPage.getByTestId("verification-row").filter({ hasText: "Neontest" })).toHaveCount(0, { timeout: 30000 });
    const after = await adminPage.request.get(href!);
    expect(after.status()).toBe(404); // deleted from the bucket once reviewed
    const v = await db.verification.findFirstOrThrow({ where: { user: { phone } } });
    expect(v.status).toBe("APPROVED");
    expect(v.idImage).toBeNull();
    console.log(`object-storage: ID photo served from the private bucket (${before.headers()["content-type"]}, ${(await before.body()).length} bytes, shrunk JPEG), then ${after.status()} after approval`);
  });

  test("Functions: the scheduled function raises a missed-check-in alert that the admin sees in the app", async ({ browser, baseURL }) => {
    const b = await db.booking.create({
      data: {
        customerId: sara.id, companionId: hanna.id, venueId: venue.id, category: "COFFEE",
        startAt: new Date(Date.now() - 3 * 3600_000), hours: 2, companionFee: 1200, serviceFee: 50, transportFee: 200, total: 1450,
        status: "IN_PROGRESS", customerCheckinAt: new Date(), companionCheckinAt: new Date(),
      },
    });
    created.bookingIds.push(b.id);
    const t0 = Date.now();
    await expect.poll(() => db.safetyAlert.count({ where: { bookingId: b.id, type: "MISSED_CHECKIN" } }), { timeout: 180000, intervals: [5000] }).toBeGreaterThan(0);
    const adminPage = await newPage(browser, baseURL!);
    await asUser(adminPage, admin);
    await adminPage.goto("/admin");
    await expect(adminPage.getByTestId("alert-row").filter({ hasText: "Missed safety check-in" }).first()).toBeVisible();
    console.log(`functions: the scheduled function created the alert ${Math.round((Date.now() - t0) / 1000)} s after the meeting went overdue; it shows on the admin dashboard`);
  });
});
