import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PNG, addisSlot, bookViaSteps, login, newPage } from "./helpers";

const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());

const PLACE = `Test Garden Café ${Math.floor(Math.random() * 90000) + 10000}`;

test.describe.serial("Profile photos, map places, location check-in and sharing (phone-sized)", () => {
  test("a companion's photo is private until the safety team approves it, then shown on the public card", async ({ browser, baseURL }) => {
    const hanna = await newPage(browser, baseURL!);
    await login(hanna, "0911000001");
    await hanna.goto("/photo");
    await hanna.getByTestId("profile-photo").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: PNG });
    await hanna.getByLabel(/clear, recent photo of me/).check();
    await hanna.getByRole("button", { name: "Upload photo" }).click();
    await expect(hanna.getByTestId("photo-status")).toContainText(/waiting for the safety team/);
    const hannaId = (await db.user.findFirstOrThrow({ where: { phone: "0911000001" } })).id;

    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    await sara.goto(`/companions/${hannaId}`);
    await expect(sara.getByTestId("avatar-photo")).toHaveCount(0); // not approved yet
    expect((await sara.request.get(`/api/photos/${hannaId}?pending=1`)).status()).toBe(404); // nobody else sees a pending photo

    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin");
    const row = admin.getByTestId("photo-row").filter({ hasText: "Hanna" });
    await expect(row).toBeVisible();
    await row.getByRole("button", { name: "Approve photo" }).click();
    await expect(admin.getByTestId("photo-row").filter({ hasText: "Hanna" })).toHaveCount(0);

    await sara.goto("/companions");
    await expect(sara.getByTestId("companion-Hanna").getByTestId("avatar-photo")).toBeVisible();
    const img = await sara.request.get(`/api/photos/${hannaId}`);
    expect(img.status()).toBe(200);
    expect((await img.body()).subarray(0, 3).toString("hex")).toBe("ffd8ff"); // shrunk to JPEG in the browser

    // PHOTO_ACCESS=public (the default): approved companion photos are visible to visitors too,
    // but photos waiting for review never are.
    const visitor = await newPage(browser, baseURL!);
    await visitor.goto("/companions");
    await expect(visitor.getByTestId("companion-Hanna").getByTestId("avatar-photo")).toBeVisible();
    expect((await visitor.request.get(`/api/photos/${hannaId}`)).status()).toBe(200);
    expect((await visitor.request.get(`/api/photos/${hannaId}?pending=1`)).status()).toBe(404);
  });

  test("a member adds a public place on the map, books there, checks in with their location and shares the meeting", async ({ browser, baseURL }) => {
    const hannaId = (await db.user.findFirstOrThrow({ where: { phone: "0911000001" } })).id;
    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    await sara.goto(`/companions/${hannaId}`);
    // They agreed on a place in messages: type it, with an optional Google Maps link. No admin check needed.
    const stepper = sara.getByTestId("booking-stepper");
    await stepper.getByRole("button", { name: /Coffee and conversation/ }).click();
    await stepper.getByTestId("step-next").click();
    const slot = addisSlot(4, 10);
    await stepper.locator(`[data-testid="day-options"] button[data-day="${slot.slice(0, 10)}"]`).click();
    await stepper.locator(`button[data-value="${slot}"]`).click();
    await stepper.getByTestId("step-next").click();
    await stepper.getByTestId("step-next").click();
    await stepper.getByTestId("place-name").fill("my house");
    await stepper.getByTestId("place-area").selectOption("Bole");
    await stepper.getByTestId("step-next").click();
    await stepper.getByTestId("platonic-agree").locator("input").check();
    await stepper.getByRole("button", { name: "Send request" }).click();
    await expect(sara.getByText(/public places only/)).toBeVisible();

    await bookViaSteps(sara, { activity: /Coffee and conversation/, slot, hours: 2, place: "", typed: { name: PLACE, area: "Bole", map: "https://www.google.com/maps/@9.0047,38.7860,17z" } });
    await expect(sara.getByText(/Request sent/)).toBeVisible();
    const place = await db.venue.findFirstOrThrow({ where: { name: PLACE } });
    expect(place.partner).toBe(false);
    expect(place.checked).toBe(true);
    expect(place.lat).toBeCloseTo(9.0047, 3);
    await expect(sara.getByText(/Request sent/)).toBeVisible();
    const bookingId = sara.url().split("/bookings/")[1].split("?")[0];
    await expect(sara.getByTestId("maps-link")).toHaveAttribute("href", /google\.com\/maps\/search/);

    // The companion sees the customer's history and must agree to the platonic rules to accept.
    const hanna = await newPage(browser, baseURL!);
    await login(hanna, "0911000001");
    await hanna.goto(`/bookings/${bookingId}`);
    await expect(hanna.getByTestId("customer-history")).toContainText(/completed meeting/);
    await hanna.getByRole("button", { name: "Accept" }).click();
    await expect(hanna.getByText(/agree to the platonic-only rules/)).toBeVisible();
    await hanna.getByLabel(/strictly platonic/).check();
    await hanna.getByRole("button", { name: "Accept" }).click();
    await expect(hanna.getByRole("button", { name: "Accept" })).toHaveCount(0);
    await sara.goto(`/bookings/${bookingId}`);
    await sara.getByRole("button", { name: /Pay now/ }).click();
    await expect(sara.getByText(/Payment received and held/)).toBeVisible();

    // Share with a trusted person: a read-only page without phone numbers.
    await sara.getByTestId("share-button").click();
    const shareUrl = await sara.getByTestId("share-url").inputValue();
    expect(shareUrl).toMatch(/\/share\/[A-Za-z0-9_-]{20,}$/);
    const mum = await newPage(browser, baseURL!);
    await mum.goto(new URL(shareUrl).pathname);
    await expect(mum.getByTestId("shared-meeting")).toContainText(PLACE);
    await expect(mum.getByTestId("shared-status")).toHaveText("Confirmed");
    await expect(mum.getByText(/0911000001/)).toHaveCount(0);

    // Location check-in: too far away is refused, at the place it works.
    await db.booking.update({ where: { id: bookingId }, data: { startAt: new Date(Date.now() - 10 * 60_000) } });
    await sara.context().setGeolocation({ latitude: place.lat! + 0.03, longitude: place.lng! });
    await sara.goto(`/bookings/${bookingId}`);
    await sara.getByRole("button", { name: /check in with my location/ }).click();
    await expect(sara.getByText(/m away/)).toBeVisible();
    await sara.context().setGeolocation({ latitude: place.lat! + 0.0005, longitude: place.lng! });
    await sara.goto(`/bookings/${bookingId}`);
    await sara.getByRole("button", { name: /check in with my location/ }).click();
    await expect(sara.getByTestId("checked-in")).toBeVisible();
    await mum.reload();
    await expect(mum.getByTestId("shared-meeting")).toContainText(/Checked in at the place:.*Sara/);

  });
});
