import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { addisSlot, bookViaSteps, cameraPhoto, login, newPage, fillIdDetails, holdSos } from "./helpers";

const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());

const NEW_COMPANION = { name: "Tesfaye", phone: `0977${String(Math.floor(Math.random() * 900000) + 100000)}` };

async function bookWith(customer: Page, companionName: string, slot: string, hours: number) {
  await customer.goto("/companions");
  await customer.getByTestId(`companion-${companionName}`).click();
  await bookViaSteps(customer, { activity: /Coffee and conversation/, slot, hours, place: "Buna Bet Bole" });
  await expect(customer.getByText(/Request sent/)).toBeVisible();
  return customer.url().split("/bookings/")[1].split("?")[0];
}

test.describe.serial("Wedaj MVP end to end (phone-sized)", () => {
  test("1. a companion signs up with phone photos, an admin approves, and they show on the home page at once", async ({ browser, baseURL }) => {
    const photo = await cameraPhoto();
    expect(photo.length).toBeGreaterThan(2_500_000);
    const companion = await newPage(browser, baseURL!);
    await companion.goto("/");
    await companion.getByTestId("home-earn").click();
    await expect(companion.getByTestId("earn-page")).toBeVisible();
    await companion.getByTestId("earn-start").click();
    await expect(companion.getByTestId("signup-steps")).toContainText("Step 1 of 4");
    await companion.getByLabel("First name").fill(NEW_COMPANION.name);
    await companion.getByLabel(/phone number/i).fill(NEW_COMPANION.phone);
    await companion.getByLabel(/^password/i).fill("wedaj-demo-2026");
    await companion.getByRole("button", { name: "Continue" }).click();

    // Demo mode shows the SMS code on screen.
    const code = (await companion.getByTestId("demo-code").innerText()).match(/\d{6}/)![0];
    await companion.getByLabel(/6-digit code/i).fill(code);
    await companion.getByRole("button", { name: "Continue" }).click();

    await expect(companion).toHaveURL(/become-companion/);
    await expect(companion.getByTestId("signup-steps")).toContainText("About you");
    await companion.getByTestId("companion-photo").setInputFiles({ name: "IMG_2041.jpg", mimeType: "image/jpeg", buffer: photo });
    await expect(companion.getByText("Done. Tap to change.")).toBeVisible();
    await companion.getByLabel("A few words about you").fill("I love coffee and showing people around Bole, from the best macchiato spots to Friendship Park.");
    await companion.getByRole("checkbox", { name: "Coffee and conversation" }).check();
    await companion.getByRole("checkbox", { name: "Bole" }).check();
    await companion.getByRole("button", { name: "Next: ID check" }).click();

    await expect(companion).toHaveURL(/verify/);
    await expect(companion.getByTestId("signup-steps")).toContainText("ID check");
    await companion.getByTestId("id-photo").setInputFiles({ name: "IMG_2042.jpg", mimeType: "image/jpeg", buffer: photo });
    await companion.getByTestId("selfie-photo").setInputFiles({ name: "IMG_2043.jpg", mimeType: "image/jpeg", buffer: photo });
    await expect(companion.getByText("Done. Tap to change.")).toHaveCount(2);
    await companion.getByRole("radio", { name: "Man", exact: true }).check();
    await fillIdDetails(companion);
    await companion.getByRole("button", { name: "Send for checking" }).click();
    await expect(companion.getByTestId("verify-pending")).toContainText("Done!");

    // The photos were shrunk in the browser before upload.
    const pending = await db.user.findFirstOrThrow({ where: { phone: NEW_COMPANION.phone }, include: { profile: { include: { slots: true } } } });
    expect(pending.pendingPhoto).toMatch(/\.jpg$/);
    expect(pending.gender).toBe("MALE");
    expect(pending.profile!.slots).toHaveLength(7);

    // Not bookable until approved.
    const customer = await newPage(browser, baseURL!);
    await customer.goto("/");
    await expect(customer.getByTestId(`companion-${NEW_COMPANION.name}`)).toHaveCount(0);

    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin");
    const row = admin.getByTestId("verification-row").filter({ hasText: NEW_COMPANION.name });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Approve" }).click();
    await expect(admin.getByTestId("verification-row").filter({ hasText: NEW_COMPANION.name })).toHaveCount(0);

    // Images were deleted when the decision was made; only the result is kept.
    const ver = await db.verification.findFirstOrThrow({ where: { user: { phone: NEW_COMPANION.phone } } });
    expect(ver.status).toBe("APPROVED");
    expect(ver.idImage).toBeNull();
    expect(ver.selfie).toBeNull();
    const audit = await db.auditLog.count({ where: { action: "verification.approve" } });
    expect(audit).toBeGreaterThan(0);

    // Visible on the home page straight away, with no extra steps.
    await customer.goto("/");
    const card = customer.getByTestId("home-companions").getByTestId(`companion-${NEW_COMPANION.name}`);
    await expect(card).toBeVisible();
    // Approving the ID also approved the profile photo, so the card shows it straight away.
    await expect(card.getByTestId("avatar-photo")).toBeVisible();
    expect((await db.user.findFirstOrThrow({ where: { phone: NEW_COMPANION.phone } })).photoStatus).toBe("APPROVED");
    const me = await newPage(browser, baseURL!);
    await login(me, NEW_COMPANION.phone);
    await me.goto("/dashboard");
    await expect(me.getByTestId("account-checklist")).toContainText("Customers can see you");
  });

  test("2-4. book, accept, pay (held), chat filter, check in, finish, rate, payout released", async ({ browser, baseURL }) => {
    const customer = await newPage(browser, baseURL!);
    const companion = await newPage(browser, baseURL!);
    await login(customer, "sara@wedaj.demo");
    await login(companion, NEW_COMPANION.phone);

    const bookingId = await bookWith(customer, NEW_COMPANION.name, addisSlot(1, 14), 2);
    await expect(customer.getByTestId("booking-summary")).toContainText("1,250 ETB");

    // The customer can't pay before the companion accepts.
    await expect(customer.getByRole("button", { name: /Pay now/ })).toHaveCount(0);

    await companion.goto(`/bookings/${bookingId}`);
    await companion.getByLabel(/strictly platonic/).check();
    await companion.getByRole("button", { name: "Accept" }).click();
    await expect(companion.getByRole("button", { name: "Accept" })).toHaveCount(0);

    await customer.goto(`/bookings/${bookingId}`);
    await customer.getByRole("button", { name: /Pay now/ }).click();
    await expect(customer.getByText(/Payment received and held/)).toBeVisible();
    let payment = await db.payment.findUniqueOrThrow({ where: { bookingId } });
    expect(payment.status).toBe("HELD");
    expect(payment.amount).toBe(1250);
    expect(payment.payout).toBe(1000);
    expect(payment.platformFee).toBe(250);

    // 3. Chat: phone numbers are blocked, normal messages go through.
    const chat = customer.getByTestId("chat");
    await chat.getByLabel("Message").fill("Call me on 0911 234 567 please");
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(customer.getByTestId("chat-warning")).toContainText(/phone number/i);
    await chat.getByLabel("Message").fill("Looking forward to it, I'll wear a green scarf.");
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(chat.getByText("I'll wear a green scarf")).toBeVisible();
    await expect(companion.getByTestId("chat")).toBeVisible();
    await companion.reload();
    await expect(companion.getByTestId("chat").getByText("I'll wear a green scarf")).toBeVisible();
    await expect(companion.getByText(/0911/)).toHaveCount(0);
    expect(await db.message.count({ where: { bookingId, blocked: true } })).toBe(1);

    // 4. Move the meeting to "now" so check-in is open (the test can't wait until tomorrow).
    await db.booking.update({ where: { id: bookingId }, data: { startAt: new Date(Date.now() - 10 * 60_000) } });

    // A wrong venue code is refused.
    await customer.goto(`/bookings/${bookingId}`);
    await customer.getByPlaceholder(/venue code/i).fill("WRONG1");
    await customer.getByRole("button", { name: "Check in at the venue" }).click();
    await expect(customer.getByText(/doesn't match this booking's venue/)).toBeVisible();

    // Customer types the code; the companion uses the QR landing page.
    await customer.getByPlaceholder(/venue code/i).fill("buna21");
    await customer.getByRole("button", { name: "Check in at the venue" }).click();
    await expect(customer.getByTestId("checked-in")).toBeVisible();
    await expect(customer.getByText(/Waiting for the other person/)).toBeVisible();

    await companion.goto("/checkin/BUNA21");
    await companion.getByRole("button", { name: "Check in at the venue" }).click();
    await expect.poll(async () => (await db.booking.findUniqueOrThrow({ where: { id: bookingId } })).companionCheckinAt).not.toBeNull();
    await companion.goto(`/bookings/${bookingId}`);
    await expect(companion.getByTestId("checked-in")).toBeVisible();
    expect((await db.booking.findUniqueOrThrow({ where: { id: bookingId } })).status).toBe("IN_PROGRESS");

    // Leave anytime: ending early still releases the full payout.
    await customer.goto(`/bookings/${bookingId}`);
    await customer.getByRole("button", { name: "Leave now" }).click();
    await expect(customer.getByText(/Meeting ended/)).toBeVisible();
    payment = await db.payment.findUniqueOrThrow({ where: { bookingId } });
    expect(payment.status).toBe("RELEASED");
    expect(payment.payout).toBe(1000);
    expect((await db.booking.findUniqueOrThrow({ where: { id: bookingId } })).status).toBe("ENDED_EARLY");

    // Both rate each other.
    await customer.getByLabel("Stars").selectOption("5");
    await customer.getByLabel(/comment/i).fill("Lovely company, very kind.");
    await customer.getByRole("button", { name: "Send review" }).click();
    await expect(customer.getByText(/appears once the other person has reviewed/)).toBeVisible();
    await companion.goto(`/bookings/${bookingId}`);
    await companion.getByLabel("Stars").selectOption("4");
    await companion.getByRole("button", { name: "Send review" }).click();
    await expect(companion.getByText(/appears once the other person has reviewed/)).toBeVisible();
    expect(await db.review.count({ where: { bookingId } })).toBe(2);

    // The rating shows on the companion's public profile.
    await customer.goto("/companions");
    await expect(customer.getByTestId(`companion-${NEW_COMPANION.name}`)).toContainText("5.0");
    await customer.screenshot({ path: "test-results/shots/browse.png" });
  });

  test("5. a report freezes the payment and SOS reaches the admin dashboard", async ({ browser, baseURL }) => {
    const customer = await newPage(browser, baseURL!);
    const companion = await newPage(browser, baseURL!);
    const admin = await newPage(browser, baseURL!);
    await login(customer, "michael@wedaj.demo");
    await login(companion, NEW_COMPANION.phone);
    await login(admin, "admin@wedaj.demo");

    const bookingId = await bookWith(customer, NEW_COMPANION.name, addisSlot(2, 10), 2);
    await companion.goto(`/bookings/${bookingId}`);
    await companion.getByLabel(/strictly platonic/).check();
    await companion.getByRole("button", { name: "Accept" }).click();
    await expect(companion.getByRole("button", { name: "Accept" })).toHaveCount(0);
    await customer.goto(`/bookings/${bookingId}`);
    await customer.getByRole("button", { name: /Pay now/ }).click();
    await expect(customer.getByText(/Payment received and held/)).toBeVisible();

    // The companion presses SOS: location goes to the safety team.
    await companion.goto(`/bookings/${bookingId}`);
    await companion.getByTestId("sos-button").click(); // a quick tap does nothing
    await companion.waitForTimeout(500);
    await expect(companion.getByTestId("sos-sent")).toHaveCount(0);
    await holdSos(companion);
    await expect(companion.getByTestId("sos-sent")).toBeVisible();
    await expect(companion.getByTestId("call-police")).toHaveAttribute("href", "tel:991");
    const alert = await db.safetyAlert.findFirstOrThrow({ where: { bookingId } });
    expect(alert.type).toBe("SOS");
    expect(alert.lat).toBeCloseTo(9.0192, 3);

    // The customer reports a problem: the payment freezes.
    await customer.goto(`/bookings/${bookingId}`);
    await customer.getByText("Report a problem").click();
    await customer.getByLabel("What happened?").selectOption("SEXUAL_REQUEST");
    await customer.getByLabel("Tell us more").fill("They asked me to come to a hotel room.");
    await customer.getByRole("button", { name: "Send report" }).click();
    await expect(customer.getByRole("status").filter({ hasText: /Report received/ })).toBeVisible();
    expect((await db.payment.findUniqueOrThrow({ where: { bookingId } })).status).toBe("FROZEN");

    // The admin sees the alert and the report, and decides the payment.
    await admin.goto("/admin");
    await expect(admin.getByTestId("alert-row").filter({ hasText: NEW_COMPANION.name })).toBeVisible();
    await expect(admin.getByTestId("admin-reports")).toContainText("SEXUAL REQUEST");
    const payRow = admin.getByTestId("payment-row").filter({ hasText: "Frozen" });
    await expect(payRow).toBeVisible();
    await admin.screenshot({ path: "test-results/shots/admin.png", fullPage: true });
    await payRow.getByRole("button", { name: "Refund customer" }).click();
    await expect.poll(async () => (await db.payment.findUniqueOrThrow({ where: { bookingId } })).status).toBe("REFUNDED");

    await admin.getByTestId("alert-row").filter({ hasText: NEW_COMPANION.name }).getByRole("button", { name: "Mark resolved" }).click();
    await expect.poll(async () => (await db.safetyAlert.findFirstOrThrow({ where: { bookingId } })).status).toBe("RESOLVED");
  });

  test("6. rules: open times only, 9 pm limit, Safe Venues only, women-only", async ({ browser, baseURL }) => {
    const customer = await newPage(browser, baseURL!);
    await login(customer, "michael@wedaj.demo");

    await customer.goto("/companions");
    await customer.getByTestId("companion-Meron").click(); // women-only companion
    await bookViaSteps(customer, { slot: addisSlot(3, 14), hours: 2, place: "Buna Bet Bole" });
    await expect(customer.getByText(/only meets women/)).toBeVisible();

    // Only open times that leave room for the activity are offered: no 2-hour walk starting at 8 pm (meetings end by 9 pm).
    await customer.goto("/companions");
    await customer.getByTestId("companion-Abel").click();
    const form = customer.getByTestId("booking-stepper");
    await form.getByRole("button", { name: /Walks and hikes/ }).click();
    await form.getByTestId("step-next").click();
    const day = addisSlot(3, 20).slice(0, 10);
    await form.locator(`[data-testid="day-options"] button[data-day="${day}"]`).click();
    await expect(form.locator(`button[data-value="${addisSlot(3, 19)}"]`)).toBeVisible();
    await expect(form.locator(`button[data-value="${addisSlot(3, 20)}"]`)).toHaveCount(0);

    // The non-partner venue never appears in the list of places.
    await form.locator(`button[data-value="${addisSlot(3, 14)}"]`).click();
    await form.getByTestId("step-next").click();
    await form.getByTestId("step-next").click();
    await expect(form.getByTestId("place-option").filter({ hasText: "Buna Bet Bole" })).toBeVisible();
    await expect(form.getByTestId("place-option").filter({ hasText: "Unity Park" })).toHaveCount(0);
  });

  test("7. home page and Amharic switch work on a phone", async ({ browser, baseURL }) => {
    const page = await newPage(browser, baseURL!);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Find your person in Addis" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: "test-results/shots/home-en.png", fullPage: true });
    await page.getByRole("button", { name: "አማርኛ" }).click();
    await expect(page.getByRole("heading", { name: "በአዲስ አበባ ወዳጅዎን ያግኙ" })).toBeVisible();
    await page.screenshot({ path: "test-results/shots/home-am.png", fullPage: true });
  });
});
