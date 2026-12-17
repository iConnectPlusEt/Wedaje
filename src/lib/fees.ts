// The Wedaj fee while people pay each other in person: companions owe Wedaj 10% of each completed meeting and
// send it by Telebirr. Pure functions, unit tested. Settings: WEDAJ_FEE_RATE (0.10) and WEDAJ_TELEBIRR.

export const FEE_GRACE_DAYS = 7; // after this many days unpaid, the companion is paused until they pay
export const FEE_WARN_DAYS = 5; // warn 2 days before the pause
export const AUTO_COMPLETE_HOURS = 12; // two check-ins count as completed 12 h after the scheduled end if nobody ends/reports it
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

export type TimedBooking = {
  startAt: Date;
  hours: number;
  customerCheckinAt?: Date | null;
  companionCheckinAt?: Date | null;
  endedAt?: Date | null;
};

type FeeBooking = TimedBooking & { wedajFee: number; status: string; feePaidAt: Date | null };
const HOUR = 3_600_000;

export function hasBothCheckins(b: Pick<TimedBooking, "customerCheckinAt" | "companionCheckinAt">): boolean {
  return !!b.customerCheckinAt && !!b.companionCheckinAt;
}

/** The booking clock starts when both people have checked in; the later check-in is the actual start. */
export function meetingStart(b: TimedBooking): Date {
  if (!hasBothCheckins(b)) return b.startAt;
  return new Date(Math.max(b.customerCheckinAt!.getTime(), b.companionCheckinAt!.getTime()));
}

/** Keep the originally agreed end time; a late arrival does not push into the next booking. */
export function meetingEnd(b: TimedBooking): Date {
  return new Date(b.startAt.getTime() + b.hours * HOUR);
}

/** Time counted for this booking, capped at its agreed end. */
export function meetingDurationMs(b: TimedBooking, endedAt = b.endedAt ?? meetingEnd(b)): number {
  const start = meetingStart(b).getTime();
  const end = Math.min(endedAt.getTime(), meetingEnd(b).getTime());
  return Math.max(0, end - start);
}

/** Round the booked companion amount in proportion to the minutes actually counted. */
export function companionFeeForTime(bookedFee: number, hours: number, durationMs: number): number {
  if (hours <= 0 || bookedFee <= 0 || durationMs <= 0) return 0;
  return Math.round(bookedFee * Math.min(durationMs, hours * HOUR) / (hours * HOUR));
}

/** Completed bookings with check-ins show the actual counted time; old records retain their booked hours. */
export function hoursForEarnings(b: TimedBooking): number {
  if (!b.endedAt || !hasBothCheckins(b)) return b.hours;
  return Math.round((meetingDurationMs(b) / HOUR) * 10) / 10;
}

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

/** Meetings with two check-ins count as completed 12 hours after their scheduled end if nobody ends or reports them. */
export function shouldAutoComplete(b: TimedBooking & { status: string }, now = new Date()): boolean {
  return (b.status === "PAID" || b.status === "IN_PROGRESS") && hasBothCheckins(b) && now.getTime() > meetingEnd(b).getTime() + AUTO_COMPLETE_HOURS * HOUR;
}

/** "Didn't happen" can be pressed from the start time until the meeting would be counted as completed. */
export function canReportNotHappened(b: TimedBooking & { status: string }, now = new Date()): boolean {
  return b.status === "PAID" && !hasBothCheckins(b) && now >= b.startAt && now.getTime() <= meetingEnd(b).getTime() + AUTO_COMPLETE_HOURS * HOUR;
}
