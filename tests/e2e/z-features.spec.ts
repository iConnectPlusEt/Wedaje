import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { addisSlot, bookViaSteps, holdSos, login, newPage } from "./helpers";

// Block someone, the earnings page, add-to-calendar, invite codes and booking for a relative.
const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());
const HOUR = 3_600_000;

test.describe.serial("December features", () => {
  test("blocking hides both people from each other; unblocking brings them back", async ({ browser, baseURL }) => {
    const selam = await db.user.findFirstOrThrow({ where: { phone: "0911000005" } });
    const tsion = await db.user.findFirstOrThrow({ where: { email: "tsion@wedaj.demo" } });
    const me = await newPage(browser, baseURL!);
    await login(me, "tsion@wedaj.demo");
    await me.goto(`/companions/${selam.id}`);
    await me.getByTestId("message-btn-phone").click();
    await expect(me).toHaveURL(/\/messages\/.+/);
    await me.getByRole("button", { name: "Hi! Are you free this week?" }).click();
    await expect(me.getByTestId("msg-mine")).toHaveCount(1);

    await me.getByTestId("block").locator("summary").click();
    await me.getByTestId("block-confirm").click();
    await expect(me).toHaveURL(/\/messages(\?|$)/);
    expect(await db.block.count({ where: { blockerId: tsion.id, blockedId: selam.id } })).toBe(1);

    await me.goto("/companions");
    await expect(me.getByTestId("companion-Hanna")).toBeVisible();
    await expect(me.getByTestId("companion-Selam")).toHaveCount(0);
    expect((await me.goto(`/companions/${selam.id}`))!.status()).toBe(404);

    // Selam no longer sees Tsion's conversation.
    const her = await newPage(browser, baseURL!);
    await login(her, "0911000005");
    await her.goto("/messages");
    await expect(her.getByTestId("convo-row").filter({ hasText: "Tsion" })).toHaveCount(0);

    await me.goto("/profile#blocked");
    const list = me.getByTestId("blocked-people");
    await list.locator("summary").click();
    await expect(list).toContainText("Selam");
    await list.getByTestId("unblock").click();
    await me.goto("/companions");
    await expect(me.getByTestId("companion-Selam")).toBeVisible();
    expect(await db.block.count({ where: { blockerId: tsion.id } })).toBe(0);
  });

  test("a local friend sees what they earned this week and what they owe Wedaj", async ({ browser, baseURL }) => {
    const kidus = await db.user.findFirstOrThrow({ where: { phone: "0911000006" } });
    const michael = await db.user.findFirstOrThrow({ where: { email: "michael@wedaj.demo" } });
    const venue = await db.venue.findFirstOrThrow({ where: { name: "Buna Bet Bole" } });
    const start = new Date(Date.now() - 3 * HOUR);
    await db.booking.create({ data: {
      customerId: michael.id, companionId: kidus.id, venueId: venue.id, category: "COFFEE", hours: 2, startAt: start, endedAt: new Date(start.getTime() + 2 * HOUR),
      status: "COMPLETED", companionFee: 800, serviceFee: 0, transportFee: 0, total: 800, wedajFee: 80,
    } });
    const me = await newPage(browser, baseURL!);
    await login(me, "0911000006");
    await me.goto("/dashboard");
    await me.getByTestId("earnings-link").click();
    await expect(me).toHaveURL(/\/dashboard\/earnings/);
    await expect(me.getByTestId("earn-month")).toContainText("800");
    await expect(me.getByTestId("earn-all")).toContainText("800");
    await expect(me.getByTestId("earn-fees")).toContainText("80");
    await expect(me.getByTestId("earn-fees")).toContainText("0953405253");
    await expect(me.getByTestId("earn-list")).toContainText("Michael");

    // Customers don't have an earnings page.
    const customer = await newPage(browser, baseURL!);
    await login(customer, "michael@wedaj.demo");
    await customer.goto("/dashboard/earnings");
    await expect(customer).toHaveURL(/\/dashboard$/);
  });

  test("a booking can be added to a calendar; only the two people can download it", async ({ browser, baseURL }) => {
    const hanna = await db.user.findFirstOrThrow({ where: { phone: "0911000001" } });
    const michael = await db.user.findFirstOrThrow({ where: { email: "michael@wedaj.demo" } });
    const venue = await db.venue.findFirstOrThrow({ where: { name: "Piassa Heritage Café" } });
    const b = await db.booking.create({ data: {
      customerId: michael.id, companionId: hanna.id, venueId: venue.id, category: "GUIDE", hours: 2, startAt: new Date(Date.now() + 48 * HOUR),
      status: "PAID", companionFee: 1200, serviceFee: 0, transportFee: 0, total: 1200,
    } });
    const me = await newPage(browser, baseURL!);
    await login(me, "michael@wedaj.demo");
    await me.goto(`/bookings/${b.id}`);
    // The "what to do now" banner orients the member: this meeting is confirmed, not started yet.
    await expect(me.getByTestId("booking-next")).toContainText("You're confirmed");
    await expect(me.getByTestId("add-to-calendar")).toBeVisible();
    await expect(me.getByTestId("calendar-google")).toHaveAttribute("href", /calendar\.google\.com/);
    const res = await me.request.get(`/api/bookings/${b.id}/calendar`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/calendar");
    const ics = await res.text();
    expect(ics).toContain("SUMMARY:City and culture guide with Hanna (Wedaj)");
    expect(ics).toContain("Piassa Heritage Café");

    const stranger = await newPage(browser, baseURL!);
    await login(stranger, "sara@wedaj.demo");
    expect((await stranger.request.get(`/api/bookings/${b.id}/calendar`)).status()).toBe(404);
    expect((await (await newPage(browser, baseURL!)).request.get(`/api/bookings/${b.id}/calendar`)).status()).toBe(401);
  });

  test("an invite link signs a new person up as invited, and both sides see the count", async ({ browser, baseURL }) => {
    test.slow(); // multi-page + the heavy admin dashboard; give it room at the tail of the suite
    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    await sara.goto("/profile");
    const code = (await sara.getByTestId("invite-code").innerText()).trim();
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    await expect(sara.getByTestId("invite-link")).toContainText(`/signup?invite=${code}`);
    await expect(sara.getByTestId("invite-count")).toContainText(": 0");

    const friend = await newPage(browser, baseURL!);
    await friend.goto(`/signup?invite=${code.toLowerCase()}`);
    await expect(friend.getByTestId("invited-by")).toContainText("Sara invited you");
    await friend.getByLabel("First name").fill("Bethel");
    await friend.getByLabel(/phone number/i).fill("0911555123");
    await friend.getByLabel(/^password/i).fill("wedaj-demo-2026");
    await friend.getByRole("button", { name: "Continue" }).click();
    await expect(friend).toHaveURL(/\/signup\/code/);
    await friend.getByLabel(/6-digit code/i).fill((await friend.getByTestId("demo-code").innerText()).match(/\d{6}/)![0]);
    await friend.getByRole("button", { name: "Continue" }).click();
    await expect(friend).not.toHaveURL(/\/signup/);
    const bethel = await db.user.findFirstOrThrow({ where: { phone: "0911555123" } });
    const saraId = (await db.user.findFirstOrThrow({ where: { email: "sara@wedaj.demo" } })).id;
    expect(bethel.invitedById).toBe(saraId);

    await sara.reload();
    await expect(sara.getByTestId("invite-count")).toContainText(": 1");
    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin#invites");
    await expect(admin.getByTestId("admin-invites")).toContainText("Sara: 1 joined");
  });

  test("someone books a local friend for a relative; the guest checks in and can press SOS from their link", async ({ browser, baseURL }) => {
    test.slow(); // multi-page + the heavy admin dashboard; give it room at the tail of the suite
    const payer = await newPage(browser, baseURL!);
    await login(payer, "tsion@wedaj.demo");
    await payer.goto("/companions");
    await payer.getByTestId("companion-Liya").click();
    await bookViaSteps(payer, { slot: addisSlot(5, 11), hours: 2, place: "Buna Bet Bole", submit: false });
    await payer.getByTestId("for-guest-toggle").check();
    await payer.getByTestId("guest-name").fill("Almaz");
    await payer.getByTestId("guest-phone").fill("0911 777 888");
    await payer.getByTestId("guest-ok").check();
    await payer.getByRole("button", { name: "Send request" }).click();
    await expect(payer.getByText(/Share the guest link/)).toBeVisible();
    const id = payer.url().split("/bookings/")[1].split("?")[0];
    await expect(payer.getByTestId("guest-info")).toContainText("Almaz");
    await expect(payer.getByTestId("guest-info")).toContainText("0911777888");
    const link = await payer.getByTestId("guest-link").inputValue();
    expect(link).toMatch(/\/guest\/[A-Za-z0-9_-]{32}$/);
    // The payer is abroad: no check-in or SOS on their page; the guest has those.
    await expect(payer.getByTestId("sos-button")).toHaveCount(0);

    // The local friend sees who they'll meet; the guest's number only shows near the meeting.
    const liya = await newPage(browser, baseURL!);
    await login(liya, "0911000007");
    await liya.goto(`/bookings/${id}`);
    await expect(liya.getByRole("heading", { level: 1 })).toContainText("with Almaz");
    await expect(liya.getByTestId("guest-info")).toContainText("booked by Tsion");
    await expect(liya.getByTestId("guest-phone-shown")).toHaveCount(0);

    // Confirmed and starting in 10 minutes: check-in is open.
    await db.booking.update({ where: { id }, data: { status: "PAID", startAt: new Date(Date.now() + 10 * 60_000) } });
    const guest = await newPage(browser, baseURL!);
    const path = new URL(link).pathname;
    await guest.goto(path);
    await expect(guest.getByTestId("guest-page")).toContainText("Hello Almaz");
    await expect(guest.getByTestId("guest-friend")).toContainText("Liya");
    await expect(guest.getByTestId("guest-status")).toHaveText("Confirmed");
    await guest.getByTestId("guest-checkin").getByPlaceholder(/code/i).fill("BUNA21");
    await guest.getByTestId("guest-checkin").getByRole("button", { name: /check in/i }).click();
    await expect(guest.getByTestId("guest-checked-in")).toBeVisible({ timeout: 15000 });
    const checked = await db.booking.findUniqueOrThrow({ where: { id } });
    expect(checked.customerCheckinAt).not.toBeNull();

    await holdSos(guest);
    await expect.poll(async () => db.safetyAlert.count({ where: { bookingId: id, type: "SOS", byGuest: true } })).toBe(1);

    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin#alerts");
    await expect(admin.getByTestId("alert-guest").filter({ hasText: "Almaz" }).first()).toContainText("booked by Tsion");

    await liya.reload();
    await expect(liya.getByTestId("guest-phone-shown")).toHaveText("0911777888");
    await payer.reload();
    // The payer is abroad: the banner points at the guest, not at a check-in they can't do.
    await expect(payer.getByTestId("booking-next")).toContainText("Almaz");
    await expect(payer.getByTestId("guest-arrived")).toContainText("Almaz");

    // A made-up link shows nothing.
    expect((await guest.goto("/guest/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"))!.status()).toBe(404);
  });
});
