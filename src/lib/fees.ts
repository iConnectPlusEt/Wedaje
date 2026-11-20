// The Wedaj fee while people pay each other in person: companions owe Wedaj 10% of each completed meeting and
// send it by Telebirr. Pure functions, unit tested. Settings: WEDAJ_FEE_RATE (0.10) and WEDAJ_TELEBIRR.

export const FEE_GRACE_DAYS = 7; // after this many days unpaid, the companion is paused until they pay
export const FEE_WARN_DAYS = 5; // warn 2 days before the pause
export const AUTO_COMPLETE_HOURS = 12; // confirmed meetings count as completed 12 h after their end, unless reported as "didn't happen"
export const OWED_STATUSES = ["COMPLETED", "ENDED_EARLY"] as const;
const DAY = 86_400_000;

export function feeRate(): number {
  const r = Number(process.env.WEDAJ_FEE_RATE);
  return Number.isFinite(r) && r >= 0 && r <= 0.5 ? r : 0.1;
}

export function wedajTelebirr(): string {
  return process.env.WEDAJ_TELEBIRR?.trim() || "0953405253";
}

export function feeFor(companionFee: number, rate = feeRate()): number {
  return Math.round(companionFee * rate);
}

type FeeBooking = { wedajFee: number; status: string; feePaidAt: Date | null; endedAt: Date | null; startAt: Date; hours: number };

export const meetingEnd = (b: { startAt: Date; hours: number }) => new Date(b.startAt.getTime() + b.hours * 3_600_000);

/** What a companion owes now, and whether they are close to (or past) the 7-day limit. */
export function feeSummary(bookings: FeeBooking[], now = new Date()) {
  const unpaid = bookings.filter((b) => (OWED_STATUSES as readonly string[]).includes(b.status) && !b.feePaidAt && b.wedajFee > 0);
  const owed = unpaid.reduce((s, b) => s + b.wedajFee, 0);
  const oldest = unpaid.map((b) => b.endedAt ?? meetingEnd(b)).sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
  const age = oldest ? (now.getTime() - oldest.getTime()) / DAY : 0;
  return {
    owed,
    count: unpaid.length,
    oldest,
    dueBy: oldest ? new Date(oldest.getTime() + FEE_GRACE_DAYS * DAY) : null,
    warn: !!oldest && age >= FEE_WARN_DAYS && age < FEE_GRACE_DAYS,
    overdue: !!oldest && age >= FEE_GRACE_DAYS,
  };
}

/** Confirmed meetings that nobody ended or reported count as completed 12 hours after they were due to end. */
export function shouldAutoComplete(b: { status: string; startAt: Date; hours: number }, now = new Date()): boolean {
  return (b.status === "PAID" || b.status === "IN_PROGRESS") && now.getTime() > meetingEnd(b).getTime() + AUTO_COMPLETE_HOURS * 3_600_000;
}

/** "Didn't happen" can be pressed from the start time until the meeting would be counted as completed. */
export function canReportNotHappened(b: { status: string; startAt: Date; hours: number }, now = new Date()): boolean {
  return (b.status === "PAID" || b.status === "IN_PROGRESS") && now >= b.startAt && !shouldAutoComplete(b, now);
}
