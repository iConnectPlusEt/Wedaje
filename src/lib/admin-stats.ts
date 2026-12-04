import { db } from "@/lib/db";
import { CATEGORIES, type CategoryKey } from "@/lib/constants";

/** The admin overview: how Wedaj is doing over the last 7, 30 or 90 days, compared with the period before. */
export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];
export function parseRange(v: string | string[] | undefined): Range {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return (RANGES as readonly number[]).includes(n) ? (n as Range) : 30;
}

const DAY = 86_400_000;
const ADDIS = 3 * 3_600_000; // Addis Ababa is UTC+3 all year: a "day" is an Addis day.

/** The Addis calendar day of a moment, as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  return new Date(d.getTime() + ADDIS).toISOString().slice(0, 10);
}

/** The last `days` Addis days, oldest first, ending today. */
/** Midnight (Addis) at the start of the first of the last `days` days, as a UTC moment. */
export function periodStart(days: number, now: Date): Date {
  const first = dayKey(new Date(now.getTime() - (days - 1) * DAY));
  return new Date(new Date(`${first}T00:00:00Z`).getTime() - ADDIS);
}

export function dayKeys(days: number, now: Date): string[] {
  return Array.from({ length: days }, (_, i) => dayKey(new Date(now.getTime() - (days - 1 - i) * DAY)));
}

/** How many of `dates` fall on each of `keys`. */
export function countByDay(dates: Date[], keys: string[]): number[] {
  const at = new Map(keys.map((k, i) => [k, i]));
  const out = keys.map(() => 0);
  for (const d of dates) {
    const i = at.get(dayKey(d));
    if (i !== undefined) out[i]++;
  }
  return out;
}

/** Percent change from the previous period; null when there is nothing to compare with. */
export function change(cur: number, prev: number): number | null {
  if (prev === 0) return null;
  return Math.round(((cur - prev) / prev) * 100);
}

export const HELD = ["COMPLETED", "ENDED_EARLY"];

/** What happened to booking requests, in the order a request moves. Statuses not listed fold into "Other". */
const OUTCOMES: { label: string; statuses: string[] }[] = [
  { label: "Met", statuses: HELD },
  { label: "Meeting now", statuses: ["IN_PROGRESS"] },
  { label: "Accepted, not met yet", statuses: ["ACCEPTED", "PAID"] },
  { label: "Waiting for an answer", statuses: ["REQUESTED"] },
  { label: "Declined", statuses: ["DECLINED"] },
  { label: "Expired (no answer)", statuses: ["EXPIRED"] },
  { label: "Cancelled", statuses: ["CANCELLED", "CANCELLED_BEFORE_START"] },
];
export function outcomes(statuses: string[]): { label: string; n: number }[] {
  const rows = OUTCOMES.map((o) => ({ label: o.label, n: statuses.filter((s) => o.statuses.includes(s)).length }));
  const known = OUTCOMES.flatMap((o) => o.statuses);
  const other = statuses.filter((s) => !known.includes(s)).length;
  return other ? [...rows, { label: "Other", n: other }] : rows;
}

/** The most booked activities, biggest first; the rest fold into "Other activities". */
export function topActivities(categories: string[], keep = 6): { label: string; n: number }[] {
  const counts = new Map<string, number>();
  for (const c of categories) counts.set(c, (counts.get(c) ?? 0) + 1);
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const label = (k: string) => CATEGORIES[k as CategoryKey]?.label ?? k;
  const top = sorted.slice(0, keep).map(([k, n]) => ({ label: label(k), n }));
  const rest = sorted.slice(keep).reduce((s, [, n]) => s + n, 0);
  return rest ? [...top, { label: "Other activities", n: rest }] : top;
}

export type Overview = Awaited<ReturnType<typeof loadOverview>>;

export async function loadOverview(range: Range, now = new Date()) {
  // Whole Addis days: the headline numbers and the daily charts count exactly the same bookings.
  const start = periodStart(range, now);
  const prevStart = new Date(start.getTime() - range * DAY);
  const inPrev = (d: Date) => d >= prevStart && d < start;
  const inCur = (d: Date) => d >= start;

  const [users, bookings, reviews, alerts, friends, approved, withPhoto, available, recent] = await Promise.all([
    db.user.findMany({ where: { role: { not: "ADMIN" }, createdAt: { gte: prevStart } }, select: { createdAt: true, role: true } }),
    db.booking.findMany({ where: { createdAt: { gte: prevStart } }, select: { createdAt: true, startAt: true, status: true, category: true, total: true, wedajFee: true, respondedAt: true } }),
    db.review.findMany({ where: { createdAt: { gte: prevStart } }, select: { createdAt: true, stars: true } }),
    db.safetyAlert.findMany({ where: { createdAt: { gte: prevStart } }, select: { createdAt: true, type: true } }),
    db.user.count({ where: { role: "COMPANION", banned: false } }),
    db.user.count({ where: { role: "COMPANION", banned: false, verificationStatus: "APPROVED" } }),
    db.user.count({ where: { role: "COMPANION", banned: false, verificationStatus: "APPROVED", photo: { not: null } } }),
    db.user.count({ where: { role: "COMPANION", banned: false, verificationStatus: "APPROVED", profile: { available: true } } }),
    db.booking.findMany({
      where: { createdAt: { gte: start } }, orderBy: { createdAt: "desc" }, take: 25,
      select: { id: true, createdAt: true, startAt: true, category: true, hours: true, total: true, status: true, customer: { select: { name: true } }, companion: { select: { name: true } } },
    }),
  ]);

  const cur = { users: users.filter((u) => inCur(u.createdAt)), bookings: bookings.filter((b) => inCur(b.createdAt)), reviews: reviews.filter((r) => inCur(r.createdAt)), alerts: alerts.filter((a) => inCur(a.createdAt)) };
  const prev = { users: users.filter((u) => inPrev(u.createdAt)), bookings: bookings.filter((b) => inPrev(b.createdAt)) };
  // A meeting counts on the day it was booked, so "held" and "requests" describe the same requests.
  const held = (list: typeof bookings) => list.filter((b) => HELD.includes(b.status));
  const fees = (list: typeof bookings) => held(list).reduce((s, b) => s + b.wedajFee, 0);
  const value = (list: typeof bookings) => held(list).reduce((s, b) => s + b.total, 0);
  // Only requests the local friend actually answered yes or no to. A customer cancelling first, or a request
  // left to expire, is not an answer. Suggesting another time sets respondedAt but leaves the booking REQUESTED:
  // that is not a yes or a no yet.
  const answered = cur.bookings.filter((b) => b.respondedAt && b.status !== "REQUESTED");
  const accepted = answered.filter((b) => b.status !== "DECLINED");

  const keys = dayKeys(range, now);
  return {
    range,
    from: start,
    to: now,
    kpis: {
      signups: { value: cur.users.length, prev: prev.users.length, change: change(cur.users.length, prev.users.length), friends: cur.users.filter((u) => u.role === "COMPANION").length },
      requests: { value: cur.bookings.length, prev: prev.bookings.length, change: change(cur.bookings.length, prev.bookings.length) },
      held: { value: held(cur.bookings).length, prev: held(prev.bookings).length, change: change(held(cur.bookings).length, held(prev.bookings).length) },
      fees: { value: fees(cur.bookings), prev: fees(prev.bookings), change: change(fees(cur.bookings), fees(prev.bookings)), meetingValue: value(cur.bookings) },
    },
    side: {
      rating: cur.reviews.length ? Math.round((cur.reviews.reduce((s, r) => s + r.stars, 0) / cur.reviews.length) * 10) / 10 : null,
      reviews: cur.reviews.length,
      acceptRate: answered.length ? Math.round((accepted.length / answered.length) * 100) : null,
      alerts: cur.alerts.length,
      sos: cur.alerts.filter((a) => a.type === "SOS").length,
    },
    daily: {
      keys,
      requests: countByDay(cur.bookings.map((b) => b.createdAt), keys),
      held: countByDay(held(cur.bookings).map((b) => b.createdAt), keys),
      customers: countByDay(cur.users.filter((u) => u.role !== "COMPANION").map((u) => u.createdAt), keys),
      friends: countByDay(cur.users.filter((u) => u.role === "COMPANION").map((u) => u.createdAt), keys),
    },
    outcomes: outcomes(cur.bookings.map((b) => b.status)),
    activities: topActivities(cur.bookings.map((b) => b.category)),
    supply: [
      { label: "Signed up", n: friends },
      { label: "ID approved", n: approved },
      { label: "Approved, with photo", n: withPhoto },
      { label: "Taking bookings", n: available },
    ],
    recent: recent.map((b) => ({
      id: b.id, booked: b.createdAt.toISOString(), meets: b.startAt.toISOString(),
      customer: b.customer.name, friend: b.companion.name,
      activity: CATEGORIES[b.category as CategoryKey]?.label ?? b.category,
      hours: b.hours, total: b.total, status: b.status,
    })),
  };
}
