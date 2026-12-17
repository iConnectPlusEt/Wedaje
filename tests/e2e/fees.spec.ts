import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { login, newPage } from "./helpers";

const db = new PrismaClient();
test.afterAll(async () => db.$disconnect());
const DAY = 86_400_000;

async function setup() {
  const dawit = await db.user.findFirstOrThrow({ where: { phone: "0911000002" } });
  const abel = await db.user.findFirstOrThrow({ where: { phone: "0911000008" } });
  const sara = await db.user.findFirstOrThrow({ where: { email: "sara@wedaj.demo" } });
  const venue = await db.venue.findFirstOrThrow({ where: { name: "Buna Bet Bole" } });
  const base = { customerId: sara.id, venueId: venue.id, category: "ACTIVITY", hours: 2, serviceFee: 0, transportFee: 0 };
  return { dawit, abel, sara, venue, base };
}

test.describe.serial("Wedaj fee (10% of completed meetings, paid by Telebirr)", () => {
  test("companions see what they owe; 7 days late hides them; the safety team marks it paid", async ({ browser, baseURL }) => {
    const { dawit, base } = await setup();
    const ended = new Date(Date.now() - 2 * DAY);
    const [a] = await Promise.all([
      db.booking.create({ data: { ...base, companionId: dawit.id, startAt: new Date(ended.getTime() - 2 * 3600_000), endedAt: ended, status: "COMPLETED", companionFee: 500, total: 500, wedajFee: 50 } }),
      db.booking.create({ data: { ...base, companionId: dawit.id, startAt: new Date(ended.getTime() - 2 * 3600_000), endedAt: ended, status: "ENDED_EARLY", companionFee: 700, total: 700, wedajFee: 70 } }),
      db.booking.create({ data: { ...base, companionId: dawit.id, startAt: new Date(ended.getTime() - 2 * 3600_000), endedAt: ended, status: "CANCELLED", companionFee: 900, total: 900, wedajFee: 90 } }),
    ]);

    const me = await newPage(browser, baseURL!);
    await login(me, "0911000002");
    await me.goto("/dashboard");
    const card = me.getByTestId("fees-card");
    await expect(card).toContainText("120 ETB");
    await expect(card).toContainText("0953405253");
    await expect(card).toContainText("0911000002");
    await expect(card.getByTestId("fee-overdue")).toHaveCount(0);

    const visitor = await newPage(browser, baseURL!);
    await visitor.goto("/companions");
    await expect(visitor.getByTestId("companion-Dawit")).toBeVisible();

    // 8 days late: paused.
    await db.booking.update({ where: { id: a.id }, data: { endedAt: new Date(Date.now() - 8 * DAY) } });
    await me.goto("/dashboard");
    await expect(me.getByTestId("fee-overdue")).toBeVisible();
    await visitor.goto("/companions");
    await expect(visitor.getByTestId("companion-Dawit")).toHaveCount(0);

    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin#fees");
    const row = admin.getByTestId("fee-row").filter({ hasText: "Dawit" });
    await expect(row).toContainText("120 ETB for 2 meeting(s)");
    await expect(row).toContainText("paused");
    await row.getByRole("button", { name: "Mark paid" }).click();
    await expect(admin.getByTestId("fee-row").filter({ hasText: "Dawit" })).toHaveCount(0);
    await expect(admin.getByTestId("admin-fees")).toContainText("Collected this month: 120 ETB");

    await me.goto("/dashboard");
    await expect(me.getByTestId("fees-card")).toContainText("Nothing to pay");
    await expect(me.getByTestId("fees-card")).toContainText("120 ETB");
    await visitor.goto("/companions");
    await expect(visitor.getByTestId("companion-Dawit")).toBeVisible();
  });

  test("only two check-ins auto-complete; a no-show can be reported without a fee", async ({ browser, baseURL }) => {
    const { abel, base } = await setup();
    const oldStart = new Date(Date.now() - 20 * 3600_000);
    const old = await db.booking.create({ data: {
      ...base, companionId: abel.id, startAt: oldStart, status: "IN_PROGRESS", customerCheckinAt: oldStart, companionCheckinAt: oldStart,
      companionFee: 900, total: 900, wedajFee: 90,
    } });
    const recent = await db.booking.create({ data: { ...base, companionId: abel.id, startAt: new Date(Date.now() - 1 * 3600_000), status: "PAID", companionFee: 900, total: 900, wedajFee: 90 } });

    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    await sara.goto(`/bookings/${recent.id}`);
    const box = sara.getByTestId("not-happened");
    await box.locator("summary").click();
    await box.getByRole("combobox").selectOption({ label: "The other person didn't come" });
    await box.getByRole("button", { name: /didn.t happen/ }).click();
    await expect(sara.getByText(/No fee is owed/)).toBeVisible();
    const r = await db.booking.findUniqueOrThrow({ where: { id: recent.id } });
    expect(r.status).toBe("CANCELLED");
    expect(r.cancelReason).toMatch(/^Didn't happen: The other person didn't come/);

    const abelPage = await newPage(browser, baseURL!);
    await login(abelPage, "0911000008");
    await abelPage.goto("/dashboard"); // the sweep runs here
    expect((await db.booking.findUniqueOrThrow({ where: { id: old.id } })).status).toBe("COMPLETED");
    await expect(abelPage.getByTestId("fees-card")).toContainText("90 ETB");
  });
});

test("Earn page: calculator, 10% fee explained, start button goes to companion sign-up", async ({ browser, baseURL }) => {
  const p = await newPage(browser, baseURL!);
  await p.goto("/");
  await p.getByTestId("home-earn").click();
  await expect(p.getByTestId("earn-calculator")).toBeVisible();
  await expect(p.getByTestId("calc-result")).toHaveText("11,600 ETB"); // 500 × 6 h × 4.3 weeks × 90%
  await p.getByRole("slider", { name: /price per hour/i }).fill("1000");
  await expect(p.getByTestId("calc-result")).toHaveText("23,200 ETB");
  await expect(p.getByTestId("earn-fee")).toContainText("10%");
  await p.getByTestId("earn-start").click();
  await expect(p).toHaveURL(/\/signup\?as=companion/);
  await p.goto("/about-the-job");
  await expect(p).toHaveURL(/\/earn$/);
});

test("browse by group: Help and care finds the newcomer helper", async ({ browser, baseURL }) => {
  const p = await newPage(browser, baseURL!);
  await p.goto("/");
  await p.goto("/companions");
  await p.getByTestId("gchip-care").click();
  await expect(p).toHaveURL(/group=care/);
  await expect(p.getByTestId("companion-Liya")).toBeVisible();
  await expect(p.getByTestId("companion-Hanna")).toHaveCount(0);
  await expect(p.getByTestId("activity-chips").locator("a")).toHaveCount(5);
  await p.getByTestId("chip-NEWCOMER").click();
  await expect(p).toHaveURL(/category=NEWCOMER/);
  await expect(p.getByTestId("companion-Liya")).toBeVisible();
});
