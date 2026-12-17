import { describe, expect, it } from "vitest";
import { canReportNotHappened, companionFeeForTime, feeFor, feeSummary, meetingDurationMs, meetingEnd, meetingStart, shouldAutoComplete } from "@/lib/fees";

const h = 3_600_000, d = 24 * h;
const now = new Date("2026-12-10T12:00:00Z");
const b = (o: Partial<{ wedajFee: number; status: string; feePaidAt: Date | null; endedAt: Date | null; startAt: Date; hours: number }> = {}) => ({
  wedajFee: 120, status: "COMPLETED", feePaidAt: null, endedAt: null, startAt: new Date(now.getTime() - 2 * d), hours: 2, ...o,
});

describe("Wedaj fee", () => {
  it("is 10% of the companion's price, rounded", () => {
    expect(feeFor(1200)).toBe(120);
    expect(feeFor(450)).toBe(45);
    expect(feeFor(1255, 0.1)).toBe(126);
  });
  it("only counts completed, unpaid meetings", () => {
    const s = feeSummary([b(), b({ status: "CANCELLED" }), b({ feePaidAt: now }), b({ status: "PAID" }), b({ status: "ENDED_EARLY", wedajFee: 60 })], now);
    expect(s.owed).toBe(180);
    expect(s.count).toBe(2);
  });
  it("warns after 5 days and pauses after 7 days unpaid", () => {
    expect(feeSummary([b({ endedAt: new Date(now.getTime() - 2 * d) })], now)).toMatchObject({ warn: false, overdue: false });
    expect(feeSummary([b({ endedAt: new Date(now.getTime() - 6 * d) })], now)).toMatchObject({ warn: true, overdue: false });
    expect(feeSummary([b({ endedAt: new Date(now.getTime() - 8 * d) })], now)).toMatchObject({ warn: false, overdue: true });
    expect(feeSummary([], now)).toMatchObject({ owed: 0, overdue: false, dueBy: null });
  });
  it("auto-completes only meetings with two check-ins, 12 hours after their effective end", () => {
    const start = new Date(now.getTime() - 15 * h);
    const checks = { customerCheckinAt: start, companionCheckinAt: start };
    expect(shouldAutoComplete({ status: "IN_PROGRESS", startAt: start, hours: 2, ...checks }, now)).toBe(true); // effective end was 8 h ago
    expect(shouldAutoComplete({ status: "PAID", startAt: start, hours: 2 }, now)).toBe(false); // no meeting proof: no fee
    expect(shouldAutoComplete({ status: "PAID", startAt: new Date(now.getTime() - 5 * h), hours: 2 }, now)).toBe(false);
    expect(shouldAutoComplete({ status: "CANCELLED", startAt: start, hours: 2 }, now)).toBe(false);
    expect(canReportNotHappened({ status: "PAID", startAt: new Date(now.getTime() - 5 * h), hours: 2 }, now)).toBe(true);
    expect(canReportNotHappened({ status: "PAID", startAt: new Date(now.getTime() + 5 * h), hours: 2 }, now)).toBe(false);
    expect(canReportNotHappened({ status: "PAID", startAt: start, hours: 2 }, now)).toBe(false);
    expect(canReportNotHappened({ status: "PAID", startAt: start, hours: 2, ...checks }, now)).toBe(false);
    expect(canReportNotHappened({ status: "IN_PROGRESS", startAt: start, hours: 2, ...checks }, now)).toBe(false);
  });
  it("starts the booked clock at the second check-in, capped by the original slot end", () => {
    const startAt = new Date("2026-12-10T09:00:00Z");
    const early = { startAt, hours: 2, customerCheckinAt: new Date("2026-12-10T08:30:00Z"), companionCheckinAt: new Date("2026-12-10T08:35:00Z") };
    const late = { startAt, hours: 2, customerCheckinAt: new Date("2026-12-10T10:30:00Z"), companionCheckinAt: new Date("2026-12-10T10:32:00Z") };
    expect(meetingStart(early).toISOString()).toBe("2026-12-10T08:35:00.000Z");
    expect(meetingEnd(early).toISOString()).toBe("2026-12-10T11:00:00.000Z");
    expect(meetingEnd(late).toISOString()).toBe("2026-12-10T11:00:00.000Z");
    expect(meetingDurationMs(early, new Date("2026-12-10T09:35:00Z"))).toBe(60 * 60_000);
  });
  it("prorates the in-person price and Wedaj fee to the time recorded", () => {
    const companionFee = companionFeeForTime(1200, 2, 60 * 60_000);
    expect(companionFee).toBe(600);
    expect(feeFor(companionFee, 0.1)).toBe(60);
    expect(companionFeeForTime(1200, 2, 0)).toBe(0);
    expect(companionFeeForTime(1200, 2, 3 * 60 * 60_000)).toBe(1200);
  });
});
