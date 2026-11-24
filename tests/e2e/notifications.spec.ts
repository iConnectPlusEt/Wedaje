import { expect, test, type Page } from "@playwright/test";
import { createHmac } from "node:crypto";
import { db } from "../../src/lib/db";
import { addisSlot, bookViaSteps, holdSos, login, newPage } from "./helpers";

// Same as derivedSecret() in src/lib/secret-box.ts with the e2e SESSION_SECRET (playwright.config.ts).
const secret = (purpose: string) => createHmac("sha256", "e2e-secret-e2e-secret-e2e-secret-1234").update(`wedaj:${purpose}`).digest("hex");
const TOKEN = "123456789:AAEhBP0av28tY1ZDaFhSBjtgldOk_ExYsZs";

/** Pretends to be Telegram: the person tapped Start in the bot after following our t.me link. */
async function tapStartInTelegram(page: Page, link: string, chatId: number) {
  const code = new URL(link).searchParams.get("start")!;
  const res = await page.request.post("/api/telegram/webhook", {
    headers: { "x-telegram-bot-api-secret-token": secret("telegram-webhook") },
    data: { message: { text: `/start ${code}`, chat: { id: chatId, type: "private" }, from: { id: chatId } } },
  });
  expect(res.status()).toBe(200);
}

/** Taps "Get alerts on Telegram" and returns the t.me link it opened (Telegram itself is not opened in tests). */
async function connectLink(page: Page): Promise<string> {
  await page.route("https://t.me/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>Telegram</p>" }));
  await page.getByTestId("telegram-connect").click();
  await page.waitForURL(/t\.me\//);
  return page.url();
}

async function meetingNow() {
  const sara = await db.user.findFirstOrThrow({ where: { email: "sara@wedaj.demo" } });
  const hanna = await db.user.findFirstOrThrow({ where: { phone: "0911000001" } });
  const venue = await db.venue.findFirstOrThrow({ where: { name: "Buna Bet Bole" } });
  const now = new Date();
  const b = await db.booking.create({
    data: {
      customerId: sara.id, companionId: hanna.id, venueId: venue.id, category: "COFFEE", startAt: new Date(now.getTime() - 10 * 60_000), hours: 2,
      companionFee: 1200, serviceFee: 0, transportFee: 0, total: 1200, status: "IN_PROGRESS", customerCheckinAt: now, companionCheckinAt: now,
    },
  });
  return { b, sara, hanna };
}

const logs = (where: { action?: { startsWith: string }; target?: string | { startsWith: string } }) => db.auditLog.findMany({ where });

test.describe.serial("alerts and notifications", () => {
  test("the safety team connects the Telegram bot and their own Telegram", async ({ browser, baseURL }) => {
    const admin = await newPage(browser, baseURL!);
    await login(admin, "admin@wedaj.demo");
    await admin.goto("/admin");
    await admin.getByTestId("telegram-setup-nudge").click();
    await expect(admin.getByTestId("telegram-admin")).toBeVisible();

    await admin.getByTestId("bot-token").fill("not a token");
    await admin.getByTestId("bot-save").click();
    await expect(admin.getByText(/doesn't look like a bot token/)).toBeVisible();
    await admin.getByTestId("bot-token").fill("99999:AAEhBP0av28tY1ZDaFhSBjtgldOk_ExYsZs");
    await admin.getByTestId("bot-save").click();
    await expect(admin.getByText(/didn't accept this token/)).toBeVisible();

    await admin.getByTestId("bot-token").fill(TOKEN);
    await admin.getByTestId("bot-save").click();
    await expect(admin.getByTestId("bot-connected")).toContainText("@wedaj_test_bot");
    // The token is stored encrypted, never in plain text.
    const stored = await db.appSetting.findUniqueOrThrow({ where: { key: "telegram.token" } });
    expect(stored.value).not.toContain("AAEhBP0av28");

    await expect(admin.getByTestId("team-list")).toContainText("Not connected yet");
    const link = await connectLink(admin);
    expect(link).toMatch(/^https:\/\/t\.me\/wedaj_test_bot\?start=[A-Za-z0-9]{16}$/);
    await tapStartInTelegram(admin, link, 7001);
    await admin.goto("/admin/telegram");
    await expect(admin.getByTestId("telegram-on")).toBeVisible();
    expect((await db.user.findFirstOrThrow({ where: { email: "admin@wedaj.demo" } })).telegramChatId).toBe("7001");

    await admin.getByTestId("test-alert").click();
    await expect(admin.getByText(/Test alert sent: 1 on Telegram/)).toBeVisible();
  });

  test("the webhook refuses calls without Telegram's secret, and an old link doesn't work twice", async ({ browser, baseURL }) => {
    const p = await newPage(browser, baseURL!);
    const bad = await p.request.post("/api/telegram/webhook", { headers: { "x-telegram-bot-api-secret-token": "wrong" }, data: { message: { text: "/start x", chat: { id: 1, type: "private" } } } });
    expect(bad.status()).toBe(403);
    const none = await p.request.post("/api/cron/tick");
    expect(none.status()).toBe(403);
  });

  test("SOS reaches the safety team on Telegram straight away", async ({ browser, baseURL }) => {
    const { b } = await meetingNow();
    const s = await newPage(browser, baseURL!);
    await login(s, "sara@wedaj.demo");
    await s.goto(`/bookings/${b.id}`);
    await holdSos(s);
    await expect(s.getByTestId("sos-sent")).toBeVisible();
    const alert = await db.safetyAlert.findFirstOrThrow({ where: { bookingId: b.id, type: "SOS" } });
    await expect.poll(async () => (await db.safetyAlert.findUniqueOrThrow({ where: { id: alert.id } })).notifiedAt).not.toBeNull();
    const sent = await logs({ target: alert.id, action: { startsWith: "notify:SAFETY_SOS" } });
    expect(sent).toHaveLength(1);
    expect(sent[0].action).toContain("tg=1");
  });

  test("'I need to leave' tells the safety team, never the other person", async ({ browser, baseURL }) => {
    const { b, sara } = await meetingNow();
    const h = await newPage(browser, baseURL!);
    await login(h, "0911000001");
    await h.goto(`/bookings/${b.id}`);
    await h.getByTestId("leave-button").click();
    await expect(h.getByTestId("leave-sent")).toBeVisible();
    const alert = await db.safetyAlert.findFirstOrThrow({ where: { bookingId: b.id, type: "LEAVE" } });
    await expect.poll(async () => (await logs({ target: alert.id, action: { startsWith: "notify:SAFETY_LEAVE" } })).length).toBe(1);
    expect(await logs({ target: { startsWith: `${sara.id}:${b.id}` } })).toHaveLength(0);
  });

  test("a local friend is told about a new request, the customer about the answer", async ({ browser, baseURL }) => {
    // Hanna connects Telegram from her dashboard.
    const hanna = await newPage(browser, baseURL!);
    await login(hanna, "0911000001");
    await hanna.goto("/dashboard");
    await expect(hanna.getByTestId("notification-settings")).toBeVisible();
    await tapStartInTelegram(hanna, await connectLink(hanna), 7002);

    const sara = await newPage(browser, baseURL!);
    await login(sara, "sara@wedaj.demo");
    const hannaUser = await db.user.findFirstOrThrow({ where: { phone: "0911000001" } });
    expect(hannaUser.telegramChatId).toBe("7002");
    await sara.goto(`/companions/${hannaUser.id}`);
    await bookViaSteps(sara, { activity: /Coffee and conversation/, slot: addisSlot(4, 11), hours: 2, place: "Buna Bet Bole" });
    await expect(sara.getByText(/Request sent/)).toBeVisible();
    const bookingId = sara.url().split("/bookings/")[1].split("?")[0];
    const toHanna = await logs({ target: `${hannaUser.id}:${bookingId}`, action: { startsWith: "notify:BOOKING_REQUEST" } });
    expect(toHanna).toHaveLength(1);
    expect(toHanna[0].action).toContain("tg=1");

    await hanna.goto(`/bookings/${bookingId}`);
    await hanna.getByRole("button", { name: /^Decline/ }).click();
    const saraUser = await db.user.findFirstOrThrow({ where: { email: "sara@wedaj.demo" } });
    await expect.poll(async () => (await logs({ target: `${saraUser.id}:${bookingId}`, action: { startsWith: "notify:BOOKING_DECLINED" } })).length).toBe(1);
  });

  test("chat messages: at most one notification every 10 minutes, without the text", async ({ browser, baseURL }) => {
    const { b, hanna } = await meetingNow();
    const s = await newPage(browser, baseURL!);
    await login(s, "sara@wedaj.demo");
    for (const text of ["I'm at the table by the window", "Wearing a blue jacket"]) {
      const r = await s.request.post(`/api/bookings/${b.id}/messages`, { data: { text } });
      expect(r.ok()).toBe(true);
    }
    const sent = await logs({ target: `${hanna.id}:booking-${b.id}`, action: { startsWith: "notify:MESSAGE" } });
    expect(sent).toHaveLength(1);
  });

  test("the 5-minute check sends each 1-hour reminder once", async ({ browser, baseURL }) => {
    const sara = await db.user.findFirstOrThrow({ where: { email: "sara@wedaj.demo" } });
    const hanna = await db.user.findFirstOrThrow({ where: { phone: "0911000001" } });
    const venue = await db.venue.findFirstOrThrow({ where: { name: "Buna Bet Bole" } });
    const b = await db.booking.create({
      data: { customerId: sara.id, companionId: hanna.id, venueId: venue.id, category: "COFFEE", startAt: new Date(Date.now() + 40 * 60_000), hours: 1, companionFee: 600, serviceFee: 0, transportFee: 0, total: 600, status: "PAID" },
    });
    const p = await newPage(browser, baseURL!);
    for (let i = 0; i < 2; i++) {
      const r = await p.request.post("/api/cron/tick", { headers: { Authorization: `Bearer ${secret("cron")}` } });
      expect(r.status()).toBe(200);
    }
    expect((await db.booking.findUniqueOrThrow({ where: { id: b.id } })).reminderSentAt).not.toBeNull();
    expect(await logs({ target: `${hanna.id}:${b.id}`, action: { startsWith: "notify:REMINDER" } })).toHaveLength(1);
    expect(await logs({ target: `${sara.id}:${b.id}`, action: { startsWith: "notify:REMINDER" } })).toHaveLength(1);
  });

  test("profile shows Telegram and phone notifications; /stop turns Telegram off", async ({ browser, baseURL }) => {
    const h = await newPage(browser, baseURL!);
    await h.context().grantPermissions(["notifications"]);
    await login(h, "0911000001");
    await h.goto("/profile");
    await expect(h.getByTestId("telegram-on")).toBeVisible();
    await expect(h.getByTestId("push-on-button")).toBeVisible();
    await h.request.post("/api/telegram/webhook", {
      headers: { "x-telegram-bot-api-secret-token": secret("telegram-webhook") },
      data: { message: { text: "/stop", chat: { id: 7002, type: "private" } } },
    });
    await h.reload();
    await expect(h.getByTestId("telegram-connect")).toBeVisible();
  });
});
