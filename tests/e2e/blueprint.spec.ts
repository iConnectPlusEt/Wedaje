import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { addisSlot, bookViaSteps, login, newPage } from "./helpers";

const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());

const hannaId = async () => (await db.user.findFirstOrThrow({ where: { phone: "0911000001" } })).id;
const saraId = async () => (await db.user.findFirstOrThrow({ where: { email: "sara@wedaj.demo" } })).id;

test.describe.serial("Blueprint screens (phone-sized)", () => {
  test("visitors browse free and preview a booking; members see the full 5-step booking", async ({ browser, baseURL }) => {
    const visitor = await newPage(browser, baseURL!);
    await visitor.goto("/");
    await expect(visitor.getByTestId("how-link")).toHaveAttribute("href", "/how-it-works");
    await expect(visitor.getByTestId("home-companions").getByTestId("companion-Hanna")).toBeVisible();
    await expect(visitor.getByTestId("bottom-nav")).toBeVisible();
    await visitor.goto("/experiences");
    await expect(visitor.getByTestId("exp-COFFEE")).toContainText(/\d/);
    await visitor.goto("/companions");
    await visitor.getByTestId("companion-Hanna").click();
    await expect(visitor.getByTestId("bio")).toBeVisible(); // visitors see the full profile
    await expect(visitor.getByTestId("booking-stepper")).toBeVisible();
    await expect(visitor.getByTestId("step-label")).toContainText("1 / 3");
    await expect(visitor.getByTestId("booking-preview-continue")).toHaveCount(0);

    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    await sara.goto(`/companions/${await hannaId()}`);
    await expect(sara.getByTestId("booking-stepper")).toBeVisible();
    await expect(sara.getByTestId("step-label")).toContainText("1 / 5");
    await sara.goto("/verification");
    await expect(sara.getByTestId("levels")).toContainText("ID checked");
  });

  test("a companion suggests another time and the customer accepts it", async ({ browser, baseURL }) => {
    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    await sara.goto(`/companions/${await hannaId()}`);
    await bookViaSteps(sara, { activity: /Coffee and conversation/, slot: addisSlot(5, 11), hours: 2, place: "Buna Bet Bole" });
    await expect(sara.getByText(/Request sent/)).toBeVisible();
    const bookingId = sara.url().split("/bookings/")[1].split("?")[0];
    await expect(sara.getByTestId("waiting-for")).toContainText(/to answer/);

    // Only one open request per companion at a time.
    await sara.goto(`/companions/${await hannaId()}`);
    await bookViaSteps(sara, { activity: /Coffee and conversation/, slot: addisSlot(5, 15), hours: 2, place: "Buna Bet Bole" });
    await expect(sara.getByText(/already have a request waiting/)).toBeVisible();

    const hanna = await newPage(browser, baseURL!);
    await login(hanna, "0911000001");
    await hanna.goto(`/bookings/${bookingId}`);
    await expect(hanna.getByTestId("answer-within")).toBeVisible();
    const form = hanna.getByTestId("suggest-form");
    const options = await form.locator("option").all();
    const value = await options[3].getAttribute("value");
    await form.locator("select").selectOption(value!);
    await form.getByRole("button", { name: "Suggest" }).click();
    await expect(hanna.getByText(/Time suggested/)).toBeVisible();

    await sara.goto(`/bookings/${bookingId}`);
    await expect(sara.getByTestId("suggested-time")).toBeVisible();
    await sara.getByRole("button", { name: "Accept new time" }).click();
    await expect(sara.getByText(/New time accepted/)).toBeVisible();
    const b = await db.booking.findUniqueOrThrow({ where: { id: bookingId } });
    expect(b.proposedStartAt).toBeNull();
    expect(new Date(b.startAt.getTime() + 3 * 3600_000).toISOString().slice(0, 16)).toBe(value);
    expect(["ACCEPTED", "PAID"]).toContain(b.status);
  });

  test("an unanswered request expires and nothing is owed", async ({ browser, baseURL }) => {
    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    const meronId = (await db.user.findFirstOrThrow({ where: { name: "Meron" } })).id;
    await sara.goto(`/companions/${meronId}`);
    await bookViaSteps(sara, { slot: addisSlot(6, 10), hours: 3, place: "Buna Bet Bole" });
    await expect(sara.getByText(/Request sent/)).toBeVisible();
    const bookingId = sara.url().split("/bookings/")[1].split("?")[0];
    await db.booking.update({ where: { id: bookingId }, data: { expiresAt: new Date(Date.now() - 60_000) } });
    await sara.goto("/dashboard");
    await expect(sara.getByTestId("booking-row").filter({ hasText: "Meron" }).filter({ hasText: /Expired/ })).toBeVisible();
    await sara.goto(`/bookings/${bookingId}`);
    await expect(sara.getByTestId("expired-note")).toContainText(/Nothing is owed/);
    expect((await db.booking.findUniqueOrThrow({ where: { id: bookingId } })).status).toBe("EXPIRED");
  });

  test("after a meeting: private answers, reviews hidden until both write, book again, favourites", async ({ browser, baseURL }) => {
    const [sId, hId] = [await saraId(), await hannaId()];
    const venue = await db.venue.findFirstOrThrow({ where: { checkinCode: "BUNA21" } });
    const done = await db.booking.create({
      data: {
        customerId: sId, companionId: hId, venueId: venue.id, category: "COFFEE", startAt: new Date(Date.now() - 5 * 3600_000), hours: 2,
        companionFee: 1200, serviceFee: 50, transportFee: 200, total: 1450, status: "COMPLETED", endedAt: new Date(Date.now() - 3 * 3600_000),
      },
    });
    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    await sara.goto(`/bookings/${done.id}`);
    await expect(sara.getByTestId("book-again")).toBeVisible();
    const qs = sara.getByTestId("private-questions");
    await qs.locator('input[name="onTime"][value="yes"]').check();
    await qs.locator('input[name="paidAsAgreed"][value="no"]').check();
    await qs.locator('input[name="feltSafe"][value="yes"]').check();
    await sara.getByLabel(/^Comment/).fill("Unique blind review text 7731");
    await sara.getByRole("button", { name: "Send review" }).click();
    await expect(sara.getByText(/appears once the other person has reviewed/)).toBeVisible();
    const r = await db.review.findFirstOrThrow({ where: { bookingId: done.id, authorId: sId } });
    expect(r.paidAsAgreed).toBe(false);

    // Hidden on Hanna's profile until Hanna reviews too.
    await sara.goto(`/companions/${hId}`);
    await expect(sara.getByText("Unique blind review text 7731")).toHaveCount(0);
    const hanna = await newPage(browser, baseURL!);
    await login(hanna, "0911000001");
    await hanna.goto(`/bookings/${done.id}`);
    await hanna.getByRole("button", { name: "Send review" }).click();
    await expect.poll(() => db.review.count({ where: { bookingId: done.id } })).toBe(2);
    await sara.goto(`/companions/${hId}`);
    await expect(sara.getByText("Unique blind review text 7731")).toBeVisible();

    // The safety team sees the "not paid as agreed" answer.
    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin");
    await expect(admin.getByTestId("admin-queue")).toBeVisible();
    await expect(admin.getByTestId("admin-answers")).toContainText(/price not as agreed/);

    // Favourites.
    await sara.getByTestId("favorite").click();
    await expect(sara.getByTestId("favorite")).toContainText("Saved");
    await sara.goto("/dashboard");
    await expect(sara.getByTestId("saved")).toContainText("Hanna");
  });
});
