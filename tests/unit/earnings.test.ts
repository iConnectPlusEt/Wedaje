import { describe, expect, it } from "vitest";
import { earningsSummary, monthStart, totals, weekStart } from "@/lib/earnings";

const row = (iso: string, fee: number, o: { status?: string; paid?: boolean; hours?: number } = {}) => ({
  startAt: new Date(iso), hours: o.hours ?? 2, companionFee: fee, wedajFee: Math.round(fee * 0.1),
  feePaidAt: o.paid ? new Date(iso) : null, status: o.status ?? "COMPLETED",
});

describe("earnings", () => {
  it("weeks start on Monday and months on the 1st, Addis time", () => {
    // Sunday 6 Dec 2026, 22:30 in Addis is still Sunday: its week began Monday 30 Nov 00:00 Addis (29 Nov 21:00 UTC).
    expect(weekStart(new Date("2026-12-06T19:30:00Z")).toISOString()).toBe("2026-11-29T21:00:00.000Z");
    // 00:30 on Monday 7 Dec in Addis starts a new week.
    expect(weekStart(new Date("2026-12-06T21:30:00Z")).toISOString()).toBe("2026-12-06T21:00:00.000Z");
    expect(monthStart(new Date("2026-12-07T10:00:00Z")).toISOString()).toBe("2026-11-30T21:00:00.000Z");
  });
  it("counts only meetings that happened, and what the friend keeps after the fee", () => {
    const t = totals([row("2026-12-01T10:00:00Z", 1000), row("2026-12-02T10:00:00Z", 500, { status: "ENDED_EARLY", hours: 1 }), row("2026-12-03T10:00:00Z", 900, { status: "CANCELLED" })]);
    expect(t).toEqual({ meetings: 2, hours: 3, earned: 1500, fees: 150, kept: 1350 });
  });
  it("uses check-in and end times for counted hours after a meeting", () => {
    const checkin = new Date("2026-12-01T10:15:00Z");
    const t = totals([{
      ...row("2026-12-01T10:00:00Z", 250, { hours: 2, status: "ENDED_EARLY" }),
      customerCheckinAt: checkin,
      companionCheckinAt: checkin,
      endedAt: new Date("2026-12-01T10:45:00Z"),
    }]);
    expect(t).toEqual({ meetings: 1, hours: 0.5, earned: 250, fees: 25, kept: 225 });
  });
  it("splits this week, this month, the 8-week series and fees owed vs paid", () => {
    const now = new Date("2026-12-07T10:00:00Z"); // Monday 7 Dec, Addis
    const s = earningsSummary([
      row("2026-12-07T08:00:00Z", 1000), // this week
      row("2026-12-03T08:00:00Z", 600, { paid: true }), // last week, this month
      row("2026-11-20T08:00:00Z", 400), // last month
    ], now);
    expect(s.week.earned).toBe(1000);
    expect(s.month.earned).toBe(1600);
    expect(s.all.earned).toBe(2000);
    expect(s.series).toHaveLength(8);
    expect(s.series[7].earned).toBe(1000);
    expect(s.series[6].earned).toBe(600);
    expect(s.series.reduce((a, w) => a + w.earned, 0)).toBe(2000);
    expect(s.feesOwed).toBe(140);
    expect(s.feesPaid).toBe(60);
  });
});
