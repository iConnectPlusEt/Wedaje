// A local friend's earnings: what they agreed with customers for meetings that happened, what Wedaj's fee was,
// and what they keep. Weeks start on Monday, Addis Ababa time. Pure functions, unit tested.
import { hoursForEarnings, OWED_STATUSES, type TimedBooking } from "./fees";

const DAY = 86_400_000;
const ADDIS = 3 * 3_600_000;

export type EarningRow = TimedBooking & { companionFee: number; wedajFee: number; feePaidAt: Date | null; status: string };
export type Totals = { meetings: number; hours: number; earned: number; fees: number; kept: number };

export const held = (b: { status: string }) => (OWED_STATUSES as readonly string[]).includes(b.status);

export function totals(rows: EarningRow[]): Totals {
  const h = rows.filter(held);
  const earned = h.reduce((s, b) => s + b.companionFee, 0);
  const fees = h.reduce((s, b) => s + b.wedajFee, 0);
  return { meetings: h.length, hours: Math.round(h.reduce((s, b) => s + hoursForEarnings(b), 0) * 10) / 10, earned, fees, kept: earned - fees };
}

/** Monday 00:00 (Addis) of the week that `d` falls in, as a UTC moment. */
export function weekStart(d: Date): Date {
  const local = new Date(d.getTime() + ADDIS);
  const monday = (local.getUTCDay() + 6) % 7; // 0 = Monday
  const day = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - monday * DAY;
  return new Date(day - ADDIS);
}

/** The 1st of the month (Addis) that `d` falls in, as a UTC moment. */
export function monthStart(d: Date): Date {
  const local = new Date(d.getTime() + ADDIS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - ADDIS);
}

/** Totals for this week, this month and all time, plus the last `weeks` weeks (oldest first) for the chart. */
export function earningsSummary(rows: EarningRow[], now = new Date(), weeks = 8) {
  const thisWeek = weekStart(now);
  const series = Array.from({ length: weeks }, (_, i) => {
    const from = new Date(thisWeek.getTime() - (weeks - 1 - i) * 7 * DAY);
    const to = new Date(from.getTime() + 7 * DAY);
    return { from, ...totals(rows.filter((b) => b.startAt >= from && b.startAt < to)) };
  });
  return {
    week: totals(rows.filter((b) => b.startAt >= thisWeek)),
    month: totals(rows.filter((b) => b.startAt >= monthStart(now))),
    all: totals(rows),
    series,
    feesOwed: rows.filter((b) => held(b) && b.wedajFee > 0 && !b.feePaidAt).reduce((s, b) => s + b.wedajFee, 0),
    feesPaid: rows.filter((b) => held(b) && b.feePaidAt).reduce((s, b) => s + b.wedajFee, 0),
  };
}
