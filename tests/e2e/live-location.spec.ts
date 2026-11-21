import { expect, test } from "@playwright/test";
import { db } from "../../src/lib/db";
import { purgeOldLocations } from "../../src/lib/live-location";
import { holdSos, login, newPage } from "./helpers";

// A meeting that is on right now, made directly in the database (the booking form only allows times an hour ahead).
async function meetingNow() {
  const sara = await db.user.findFirstOrThrow({ where: { email: "sara@wedaj.demo" } });
  const hanna = await db.user.findFirstOrThrow({ where: { phone: "0911000001" } });
  const venue = await db.venue.findFirstOrThrow({ where: { name: "Buna Bet Bole" } });
  const now = new Date();
  const b = await db.booking.create({
    data: {
      customerId: sara.id, companionId: hanna.id, venueId: venue.id, category: "COFFEE", startAt: new Date(now.getTime() - 10 * 60_000), hours: 2,
      companionFee: 1200, serviceFee: 0, transportFee: 0, total: 1200, status: "IN_PROGRESS",
      customerCheckinAt: now, companionCheckinAt: now,
    },
  });
  return { b, sara, hanna };
}

test.describe("live location and SOS during a meeting", () => {
  test("live location is opt-in, shows on my own share link only, never to the other person", async ({ browser, baseURL }) => {
    const { b, sara } = await meetingNow();
    const s = await newPage(browser, baseURL!);
    await login(s, "sara@wedaj.demo");
    await s.goto(`/bookings/${b.id}`);
    await expect(s.getByTestId("live-start")).toBeVisible(); // off until she turns it on
    await s.getByTestId("share-button").click();
    const url = await s.getByTestId("share-url").inputValue();
    const family = await newPage(browser, baseURL!);
    await family.goto(url);
    await expect(family.getByTestId("shared-live")).toContainText("hasn't turned on live location");

    await s.getByTestId("live-start").click();
    await expect(s.getByTestId("live-on")).toContainText("last sent");
    const point = await db.meetingLocation.findUniqueOrThrow({ where: { bookingId_userId: { bookingId: b.id, userId: sara.id } } });
    expect(point.lat).toBeCloseTo(9.0192, 3);
    await family.reload();
    await expect(family.getByTestId("shared-live-map")).toHaveAttribute("href", /9\.0192/);

    // Hanna (the other person) never sees Sara's location, and her own link doesn't show it either.
    const h = await newPage(browser, baseURL!);
    await login(h, "0911000001");
    await h.goto(`/bookings/${b.id}`);
    expect(await h.locator("main").innerHTML()).not.toContain("9.0192");
    await h.getByTestId("share-button").click();
    const hannaUrl = await h.getByTestId("share-url").inputValue();
    expect(hannaUrl).not.toBe(url);
    await family.goto(hannaUrl);
    await expect(family.getByTestId("shared-live")).toContainText("hasn't turned on live location");

    // Stop deletes the point.
    await s.getByTestId("live-stop").click();
    await expect.poll(() => db.meetingLocation.count({ where: { bookingId: b.id, userId: sara.id } })).toBe(0);
  });

  test("SOS needs a 2-second hold, then shows call buttons, turns the share link red and reaches the admin with location", async ({ browser, baseURL }) => {
    const { b } = await meetingNow();
    const s = await newPage(browser, baseURL!);
    await login(s, "sara@wedaj.demo");
    await s.goto(`/bookings/${b.id}`);
    await s.getByTestId("share-button").click();
    const url = await s.getByTestId("share-url").inputValue();
    await holdSos(s, 600); // too short: nothing is sent
    await expect(s.getByTestId("sos-sent")).toHaveCount(0);
    await holdSos(s);
    await expect(s.getByTestId("sos-sent")).toBeVisible();
    await expect(s.getByTestId("call-police")).toHaveAttribute("href", "tel:991");
    await expect(s.getByTestId("call-wedaj")).toContainText("0953405253");
    await expect(s.getByTestId("live-on")).toBeVisible(); // live location turned on by itself

    const family = await newPage(browser, baseURL!);
    await family.goto(url);
    await expect(family.getByTestId("shared-sos")).toContainText("pressed SOS");
    await expect(family.getByTestId("shared-live-map")).toBeVisible();

    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin");
    const row = admin.getByTestId("alert-row").filter({ hasText: "SOS" }).filter({ hasText: "Sara" }).first();
    await expect(row.getByTestId("alert-live")).toBeVisible();
  });

  test("'I need to leave' sends a quiet alert the other person can't see", async ({ browser, baseURL }) => {
    const { b } = await meetingNow();
    const h = await newPage(browser, baseURL!);
    await login(h, "0911000001");
    await h.goto(`/bookings/${b.id}`);
    await h.getByTestId("leave-button").click();
    await expect(h.getByTestId("leave-sent")).toContainText("reason to leave");
    const alert = await db.safetyAlert.findFirstOrThrow({ where: { bookingId: b.id, type: "LEAVE" } });
    expect(alert.lat).toBeCloseTo(9.0192, 3);

    const s = await newPage(browser, baseURL!);
    await login(s, "sara@wedaj.demo");
    await s.goto(`/bookings/${b.id}`);
    await expect(s.locator("main")).not.toContainText(/needs to leave|asked to leave/i);
    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin");
    await expect(admin.getByTestId("alert-row").filter({ hasText: "Needs to leave" }).filter({ hasText: "Hanna" }).first()).toBeVisible();
  });

  test("location is refused outside the meeting and deleted 12 hours after it", async ({ browser, baseURL }) => {
    const { b, sara } = await meetingNow();
    const s = await newPage(browser, baseURL!);
    await login(s, "sara@wedaj.demo");
    await db.booking.update({ where: { id: b.id }, data: { startAt: new Date(Date.now() - 5 * 3600_000) } }); // ended 3 h ago
    const res = await s.request.post(`/api/bookings/${b.id}/location`, { data: { lat: 9.01, lng: 38.75 }, headers: { Origin: baseURL! } });
    expect(res.status()).toBe(400);
    await db.meetingLocation.create({ data: { bookingId: b.id, userId: sara.id, lat: 9.01, lng: 38.75, at: new Date(Date.now() - 3 * 3600_000) } });
    await purgeOldLocations(new Date(Date.now() + 10 * 3600_000));
    expect(await db.meetingLocation.count({ where: { bookingId: b.id } })).toBe(0);
  });
});
