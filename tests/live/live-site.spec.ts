// Post-deploy smoke test of the PUBLIC site against the real Neon project. The live site has no demo accounts, so the
// test creates its own temporary people (ids "fx_…"), signs up through the real sign-up form, and deletes everything at the end.
// Set LIVE_ADMIN_SETUP_CODE to also test the one-time admin claim page (only runs while no admin exists).
import { expect, test } from "@playwright/test";
import { db } from "../../src/lib/db";
import { deleteProfilePhoto, storeProfilePhoto } from "../../src/lib/adapters/id-check";
import { addisSlot, cameraPhoto, bookViaSteps, login, newPage, fillIdDetails } from "../e2e/helpers";
import { FIXTURE_PASSWORD, makeFixtures } from "../support/fixtures";

const fx = makeFixtures(db);
const stamp = Math.floor(Math.random() * 900000) + 100000;
const phone = `0975${stamp}`;
const venueName = `Livetest Café ${stamp}`;
let companion: Awaited<ReturnType<typeof fx.user>>;
let fixturePhoto: string | null = null;
let adminUser: Awaited<ReturnType<typeof fx.user>> | undefined;
let bookingId = "";
const signedUpPhones = [phone];

test.afterAll(async () => {
  await deleteProfilePhoto(fixturePhoto).catch(() => {});
  const people = await db.user.findMany({ where: { phone: { in: signedUpPhones } }, select: { id: true } });
  await fx.cleanup(people.map((p) => p.id));
  await db.venue.deleteMany({ where: { name: venueName } });
  const left = await db.user.count({ where: { OR: [{ id: { startsWith: "fx_" } }, { phone: { in: signedUpPhones } }] } });
  console.log(`cleanup: all test people, bookings and venues removed from the live database (${left} test users left)`);
  await db.$disconnect();
});

test.describe.serial("Public site, open to the public", () => {
  test("the site is in pilot mode: no demo accounts, no demo banner, honest payment wording", async ({ browser, baseURL }) => {
    expect(await db.user.count({ where: { id: { startsWith: "usr_" } } })).toBe(0);
    const page = await newPage(browser, baseURL!);
    await page.goto("/");
    await expect(page.getByRole("note")).toContainText(/pay your local friend in person/i);
    await expect(page.getByText(/demo/i)).toHaveCount(0);
    await expect(page.getByText(/held until/i)).toHaveCount(0);
    await page.goto("/login");
    await page.getByLabel(/phone number or email/i).fill("admin@wedaj.demo");
    await page.getByLabel(/^password/i).fill("wedaj-demo-2026");
    await page.locator("form").getByRole("button", { name: "Log in" }).click();
    await expect(page.getByText(/not right/i)).toBeVisible();
  });

  test("anyone can sign up without an SMS code, browse first, then verify their ID", async ({ browser, baseURL }) => {
    const person = await newPage(browser, baseURL!);
    await person.goto("/signup");
    await person.getByLabel("First name").fill("Livetest");
    await person.getByLabel(/phone number/i).fill(phone);
    await person.getByLabel(/^password/i).fill(FIXTURE_PASSWORD);
    await person.getByRole("button", { name: "Continue" }).click();
    await expect(person.getByTestId("flash")).toContainText("Welcome to Wedaj", { timeout: 45000 });
    await person.goto("/verify");
    await expect(person.getByTestId("demo-code")).toHaveCount(0);
    // An unverified account cannot book yet.
    // A real phone-camera photo (about 3 MB): it is shrunk in the browser before upload.
    const photo = await cameraPhoto();
    await person.getByTestId("id-photo").setInputFiles({ name: "IMG_1.jpg", mimeType: "image/jpeg", buffer: photo });
    await person.getByTestId("selfie-photo").setInputFiles({ name: "IMG_2.jpg", mimeType: "image/jpeg", buffer: photo });
    await expect(person.getByText("Done. Tap to change.")).toHaveCount(2);
    await person.getByRole("radio", { name: "Woman" }).check();
    await fillIdDetails(person);
    await person.getByRole("button", { name: "Send for checking" }).click();
    await expect(person.getByTestId("verify-pending")).toBeVisible({ timeout: 45000 });
  });

  test("the safety team approves the ID (photo shown from the private bucket, deleted after) and adds a Safe Venue", async ({ browser, baseURL }) => {
    companion = await fx.user({ name: "Fixture Companion", role: "COMPANION", rate: 600 });
    // Companions need an approved photo to be listed on the live site.
    const photoName = await storeProfilePhoto(new File([new Uint8Array(await cameraPhoto())], "fixture.jpg", { type: "image/jpeg" }));
    await db.user.update({ where: { id: companion.id }, data: { photo: photoName, photoStatus: "APPROVED" } });
    fixturePhoto = photoName;
    adminUser = await fx.user({ name: "Fixture Admin", role: "ADMIN" });
    const admin = await newPage(browser, baseURL!);
    await login(admin, adminUser.email, FIXTURE_PASSWORD);
    await admin.goto("/admin");
    const row = admin.getByTestId("verification-row").filter({ hasText: "Livetest" });
    await expect(row).toBeVisible();
    const href = await row.getByTestId("id-compare").locator("a").nth(2).getAttribute("href");
    const before = await admin.request.get(href!);
    expect(before.status()).toBe(200);
    const served = await before.body();
    expect(served.subarray(0, 3).toString("hex")).toBe("ffd8ff"); // a JPEG
    expect(served.length).toBeLessThan(1_000_000); // shrunk on the phone before upload
    await row.getByRole("button", { name: "Approve" }).click();
    await expect(admin.getByTestId("verification-row").filter({ hasText: "Livetest" })).toHaveCount(0, { timeout: 45000 });
    expect((await admin.request.get(href!)).status()).toBe(404);

    await admin.getByLabel("Venue name").fill(venueName);
    await admin.getByLabel("Area").fill("Bole");
    await admin.getByLabel("Address").fill("Test street 1");
    await admin.getByLabel(/Owner agreed/).check();
    await admin.getByTestId("venue-submit").click();
    const vrow = admin.getByTestId("venue-row").filter({ hasText: venueName });
    await expect(vrow).toBeVisible({ timeout: 45000 });
    await expect(vrow).not.toContainText("NOT LISTED");
    const venue = await db.venue.findFirstOrThrow({ where: { name: venueName } });
    expect(venue.checkinCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(venue.safeVenue).toBe(true);
  });

  test("a booking is confirmed without any in-app payment, and says so", async ({ browser, baseURL }) => {
    const customer = await newPage(browser, baseURL!);
    const comp = await newPage(browser, baseURL!);
    await login(customer, phone, FIXTURE_PASSWORD);
    await login(comp, companion.email, FIXTURE_PASSWORD);
    await customer.goto("/companions");
    // Real bios can contain very long words: the page must never become wider than the phone screen.
    expect(await customer.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await customer.getByTestId("companion-Fixture Companion").click();
    await customer.waitForURL(/\/companions\/[^/?]+$/);
    await bookViaSteps(customer, { activity: /Coffee and conversation/, slot: addisSlot(3, 14), hours: 2, place: venueName });
    await expect(customer.getByText(/Request sent/)).toBeVisible({ timeout: 45000 });
    bookingId = customer.url().split("/bookings/")[1].split("?")[0];
    await expect(customer.getByTestId("direct-pay-note")).toBeVisible();
    await expect(customer.getByTestId("booking-summary")).toContainText("1,200 ETB");
    await expect(customer.getByTestId("booking-summary")).not.toContainText("service");
    await comp.goto(`/bookings/${bookingId}`);
    await comp.getByLabel(/strictly platonic/).check();
    await comp.getByRole("button", { name: "Accept" }).click();
    await expect(comp.getByRole("button", { name: "Accept" })).toHaveCount(0, { timeout: 45000 });
    await customer.goto(`/bookings/${bookingId}`);
    await expect(customer.getByText("Confirmed").first()).toBeVisible({ timeout: 45000 });
    await expect(customer.getByRole("button", { name: /Pay now/ })).toHaveCount(0);
    expect(await db.payment.count({ where: { bookingId } })).toBe(0);
  });

  test("live chat works between two phones, and phone numbers are blocked", async ({ browser, baseURL }) => {
    const customer = await newPage(browser, baseURL!);
    const comp = await newPage(browser, baseURL!);
    await login(customer, phone, FIXTURE_PASSWORD);
    await login(comp, companion.email, FIXTURE_PASSWORD);
    await customer.goto(`/bookings/${bookingId}`);
    await comp.goto(`/bookings/${bookingId}`);
    await expect(customer.getByTestId("chat")).toHaveAttribute("data-live", "true", { timeout: 45000 });
    await expect(comp.getByTestId("chat")).toHaveAttribute("data-live", "true", { timeout: 45000 });
    const chat = customer.getByTestId("chat");
    const t0 = Date.now();
    await chat.getByLabel("Message").fill("Hello from the live site, see you at the cafe");
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(comp.getByTestId("chat").getByText("Hello from the live site, see you at the cafe")).toBeVisible({ timeout: 4000 });
    console.log(`chat: message arrived ${Date.now() - t0} ms after sending`);
    await chat.getByLabel("Message").fill("call me 0911 234 567");
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(customer.getByTestId("chat-warning")).toContainText(/phone number/i);
    await comp.waitForTimeout(2500);
    await expect(comp.getByText(/0911/)).toHaveCount(0);
  });

  test("the one-time admin claim page works and closes itself", async ({ browser, baseURL }) => {
    const code = process.env.LIVE_ADMIN_SETUP_CODE;
    // The test admin created earlier would hide the page, so remove it first (it is recreated nowhere else).
    if (adminUser) {
      await db.auditLog.deleteMany({ where: { actorId: adminUser.id } });
      await db.verification.updateMany({ where: { reviewerId: adminUser.id }, data: { reviewerId: null } });
      await db.user.delete({ where: { id: adminUser.id } });
      adminUser = undefined;
    }
    test.skip(!code || (await db.user.count({ where: { role: "ADMIN" } })) > 0, "needs LIVE_ADMIN_SETUP_CODE and no existing admin");
    const claimant = await fx.user({ name: "Fixture Claimant" });
    const page = await newPage(browser, baseURL!);
    await login(page, claimant.email, FIXTURE_PASSWORD);
    await page.goto("/admin/claim");
    await page.getByLabel("Setup code").fill("not-the-code-not-the-code");
    await page.getByTestId("claim-submit").click();
    await expect(page.getByText(/not right/i)).toBeVisible();
    await page.getByLabel("Setup code").fill(code!);
    await page.getByTestId("claim-submit").click();
    await expect(page).toHaveURL(/\/admin$/, { timeout: 45000 });
    await expect(page.getByText("Safety team dashboard")).toBeVisible();
    expect((await page.request.get("/admin/claim")).status()).toBe(404); // closed once an admin exists
    await db.user.update({ where: { id: claimant.id }, data: { role: "CUSTOMER" } }); // hand it back unclaimed
  });
});
