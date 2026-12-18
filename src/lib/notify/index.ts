// Tells people when something happens: on Telegram (if they connected it) and as a phone notification
// (if they turned it on). Sending never throws and never blocks the action for long; every send is logged.
import { db } from "../db";
import { adminAccounts } from "../admin-access";
import { telegramBot } from "../settings";
import { tgCall } from "../adapters/telegram";
import { sendPush } from "../adapters/webpush";
import { sendNativePush } from "../adapters/nativepush";
import { CATEGORIES, isCategory } from "../constants";
import { formatAddis } from "../time";
import { notificationText, reminderDue, safetyText, shouldNotifyMessage, type NotifyEvent } from "./texts";
import { siteUrl } from "../site";

export { siteUrl };

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([p, new Promise<undefined>((ok) => { timer = setTimeout(() => ok(undefined), ms); })]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function log(target: string, action: string) {
  await db.auditLog.create({ data: { actorId: "system", action, target: target.slice(0, 300) } }).catch(() => {});
}

type Delivery = { telegram: boolean; push: number; native: number };

/** Sends one notification to one person on every channel they turned on. */
async function deliver(user: { id: string; telegramChatId: string | null }, text: { title: string; body: string; url: string }, tag: string): Promise<Delivery> {
  const out: Delivery = { telegram: false, push: 0, native: 0 };
  const link = text.url.startsWith("http") ? text.url : `${siteUrl()}${text.url}`;
  const jobs: Promise<unknown>[] = [];
  if (user.telegramChatId) {
    jobs.push((async () => {
      const bot = await telegramBot();
      if (!bot) return;
      const r = await tgCall(bot.token, "sendMessage", {
        chat_id: user.telegramChatId,
        text: `${text.title}\n${text.body}`,
        disable_web_page_preview: true,
        ...(link.startsWith("https://") ? { reply_markup: { inline_keyboard: [[{ text: "Open Wedaj", url: link }]] } } : {}),
      });
      out.telegram = r.ok;
      // They blocked the bot: stop trying.
      if (!r.ok && /blocked|deactivated|chat not found/i.test(r.description ?? "")) {
        await db.user.update({ where: { id: user.id }, data: { telegramChatId: null } }).catch(() => {});
      }
    })());
  }
  jobs.push((async () => {
    const subs = await db.pushSubscription.findMany({ where: { userId: user.id } });
    const payload = JSON.stringify({ title: text.title, body: text.body, url: text.url, tag });
    for (const s of subs) {
      const r = await sendPush(s, payload);
      if (r === "sent") out.push++;
      if (r === "gone") await db.pushSubscription.delete({ where: { id: s.id } }).catch(() => {});
    }
  })());
  jobs.push((async () => {
    const tokens = await db.nativePushToken.findMany({ where: { userId: user.id } });
    for (const d of tokens) {
      const r = await sendNativePush(d.token, { title: text.title, body: text.body, url: text.url });
      if (r === "sent") out.native++;
      if (r === "gone") await db.nativePushToken.delete({ where: { id: d.id } }).catch(() => {});
    }
  })());
  await Promise.allSettled(jobs);
  return out;
}

/** Notify one person. Waits at most 6 seconds; errors are logged, never thrown. */
export async function notifyUser(userId: string, event: NotifyEvent): Promise<void> {
  try {
    await withTimeout((async () => {
      const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, language: true, telegramChatId: true, banned: true } });
      if (!user || user.banned) return;
      const text = notificationText(event, user.language);
      const key = "bookingId" in event ? event.bookingId : "url" in event ? event.url : event.kind.toLowerCase();
      const d = await deliver(user, text, "bookingId" in event ? `booking-${event.bookingId}` : key);
      await log(`${userId}:${key}`, `notify:${event.kind}:tg=${d.telegram ? 1 : 0}:push=${d.push}:native=${d.native}`);
    })(), 6000);
  } catch (e) {
    await log(userId, `notify-error:${event.kind}:${e instanceof Error ? e.message.slice(0, 80) : "?"}`);
  }
}

/** Short booking facts used by several notifications. */
async function bookingFacts(bookingId: string) {
  return db.booking.findUnique({ where: { id: bookingId }, include: { customer: true, companion: true, venue: true } });
}

const activity = (key: string) => (isCategory(key) ? CATEGORIES[key] : { label: "A meeting", labelAm: "ቀጠሮ" });

/** Booking events: the right person is told (never the one who acted). */
export async function notifyBooking(bookingId: string, kind: "BOOKING_REQUEST" | "BOOKING_ACCEPTED" | "BOOKING_DECLINED" | "TIME_SUGGESTED" | "BOOKING_CANCELLED", actorId: string) {
  try {
    const b = await bookingFacts(bookingId);
    if (!b) return;
    const actor = actorId === b.customerId ? b.customer : b.companion;
    const other = actorId === b.customerId ? b.companion : b.customer;
    const when = formatAddis(kind === "TIME_SUGGESTED" && b.proposedStartAt ? b.proposedStartAt : b.startAt);
    // A request made for a guest names both, so the local friend knows who they will meet.
    const first = actorId === b.customerId && b.guestName ? `${actor.name.split(" ")[0]} (for ${b.guestName})` : actor.name.split(" ")[0];
    const event: NotifyEvent =
      kind === "BOOKING_REQUEST" ? { kind, bookingId, from: first, when, activity: activity(b.category).label, activityAm: activity(b.category).labelAm }
        : kind === "BOOKING_DECLINED" ? { kind, bookingId, by: first }
          : { kind, bookingId, by: first, when };
    await notifyUser(other.id, event);
  } catch { /* never block the booking */ }
}

/** A new message: at most one notification per conversation every 10 minutes, without the text. */
export async function notifyMessage(recipientId: string, fromName: string, threadKey: string, url: string, now = new Date()) {
  try {
    const target = `${recipientId}:${threadKey}`;
    const last = await db.auditLog.findFirst({ where: { target, action: { startsWith: "notify:MESSAGE" } }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
    if (!shouldNotifyMessage(last?.createdAt ?? null, now)) return;
    await withTimeout((async () => {
      const user = await db.user.findUnique({ where: { id: recipientId }, select: { id: true, language: true, telegramChatId: true, banned: true } });
      if (!user || user.banned) return;
      const d = await deliver(user, notificationText({ kind: "MESSAGE", from: fromName.split(" ")[0], url }, user.language), threadKey);
      await log(target, `notify:MESSAGE:tg=${d.telegram ? 1 : 0}:push=${d.push}:native=${d.native}`);
    })(), 6000);
  } catch { /* never block the message */ }
}

/** Everyone on the safety team: claimed admins and the accounts in ADMIN_ACCOUNTS. */
export async function safetyTeam() {
  const list = [...adminAccounts()];
  return db.user.findMany({
    where: { banned: false, OR: [{ role: "ADMIN" }, { email: { in: list.filter((x) => x.includes("@")) } }, { phone: { in: list.filter((x) => !x.includes("@")) } }] },
    select: { id: true, name: true, telegramChatId: true },
  });
}

/** Sends a safety alert to the whole team (and the safety Telegram group, if set). Marks it as sent. */
export async function notifySafetyAlert(alertId: string): Promise<{ telegram: number; push: number; native: number }> {
  const total = { telegram: 0, push: 0, native: 0 };
  const attemptAt = new Date();
  const claimed = await db.safetyAlert.updateMany({
    where: {
      id: alertId,
      notifiedAt: null,
      OR: [{ notificationAttemptAt: null }, { notificationAttemptAt: { lt: new Date(attemptAt.getTime() - 2 * 60_000) } }],
    },
    data: { notificationAttemptAt: attemptAt },
  });
  if (!claimed.count) return total;
  const releaseClaim = () => db.safetyAlert.updateMany({
    where: { id: alertId, notifiedAt: null, notificationAttemptAt: attemptAt },
    data: { notificationAttemptAt: null },
  });
  try {
    const a = await db.safetyAlert.findUnique({
      where: { id: alertId },
      include: { user: true, booking: { include: { customer: true, companion: true, venue: true } } },
    });
    if (!a) { await releaseClaim(); return total; }
    const b = a.booking;
    const other = a.userId === b.customerId ? b.companion : b.customer;
    const loc = a.lat == null ? await db.meetingLocation.findUnique({ where: { bookingId_userId: { bookingId: b.id, userId: a.userId } } }) : null;
    // A guest's alert: the guest is the person in danger; the payer (who may be abroad) is listed too.
    const guest = a.byGuest && b.guestName;
    const text = safetyText({
      type: a.type,
      raisedBy: guest ? b.guestName! : a.userId === b.customerId && b.guestName ? b.guestName : a.user.name,
      raisedByPhone: guest ? b.guestPhone : a.userId === b.customerId && b.guestName ? b.guestPhone : a.user.phone,
      bookedBy: b.guestName && a.userId === b.customerId ? { name: a.user.name, phone: a.user.phone } : null,
      other: a.userId === b.customerId ? other.name : (b.guestName ?? other.name),
      otherPhone: a.userId === b.customerId ? other.phone : (b.guestPhone ?? other.phone),
      trustedContact: a.user.trustedContact,
      place: `${b.venue.name}, ${b.venue.area}`,
      when: formatAddis(b.startAt),
      lat: a.lat ?? loc?.lat,
      lng: a.lng ?? loc?.lng,
      adminUrl: `${siteUrl()}/admin`,
    });
    const r = await sendToTeam(text, `alert-${a.id}`);
    await log(a.id, `notify:SAFETY_${a.type}:tg=${r.telegram}:push=${r.push}:native=${r.native}`);
    if (r.telegram + r.push + r.native > 0) {
      await db.safetyAlert.updateMany({ where: { id: alertId, notificationAttemptAt: attemptAt }, data: { notifiedAt: new Date(), notificationAttemptAt: null } });
    } else {
      // No channel acknowledged delivery. Leave it queued for the next cron pass.
      await releaseClaim();
    }
    return r;
  } catch (e) {
    await releaseClaim().catch(() => {});
    await log(alertId, `notify-error:SAFETY:${e instanceof Error ? e.message.slice(0, 80) : "?"}`);
    return total;
  }
}

export async function sendToTeam(text: { title: string; body: string }, tag: string): Promise<{ telegram: number; push: number; native: number }> {
  const out = { telegram: 0, push: 0, native: 0 };
  const team = await safetyTeam();
  const msg = { title: text.title, body: text.body, url: "/admin" };
  const results = await Promise.allSettled(team.map((u) => deliver(u, msg, tag)));
  for (const r of results) if (r.status === "fulfilled") { out.telegram += r.value.telegram ? 1 : 0; out.push += r.value.push; out.native += r.value.native; }
  const bot = await telegramBot();
  if (bot?.safetyChatId) {
    const r = await tgCall(bot.token, "sendMessage", { chat_id: bot.safetyChatId, text: `${text.title}\n${text.body}`, disable_web_page_preview: true });
    if (r.ok) out.telegram++;
  }
  return out;
}

/** Runs every few minutes: alerts nobody was told about yet (any source), and the 1-hour meeting reminders. */
export async function sendPending(now = new Date()) {
  const alerts = await db.safetyAlert.findMany({ where: { notifiedAt: null }, select: { id: true }, take: 50 });
  for (const a of alerts) await notifySafetyAlert(a.id);

  const soon = await db.booking.findMany({
    where: { status: "PAID", reminderSentAt: null, startAt: { gt: now, lte: new Date(now.getTime() + 60 * 60_000) } },
    include: { customer: true, companion: true, venue: true },
    take: 100,
  });
  let reminders = 0;
  for (const b of soon.filter((x) => reminderDue(x, now))) {
    const claimed = await db.booking.updateMany({ where: { id: b.id, reminderSentAt: null }, data: { reminderSentAt: now } });
    if (claimed.count === 0) continue;
    const when = formatAddis(b.startAt);
    const place = b.venue.name;
    await Promise.all([
      notifyUser(b.customerId, { kind: "REMINDER", bookingId: b.id, with: b.companion.name.split(" ")[0], when, place }),
      notifyUser(b.companionId, { kind: "REMINDER", bookingId: b.id, with: (b.guestName ?? b.customer.name).split(" ")[0], when, place }),
    ]);
    reminders++;
  }
  return { alerts: alerts.length, reminders };
}
