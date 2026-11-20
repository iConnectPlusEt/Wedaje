import { describe, expect, it } from "vitest";
import { canReportNotHappened, feeFor, feeSummary, shouldAutoComplete } from "@/lib/fees";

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
  it("counts confirmed meetings as completed 12 hours after their end, unless someone reports it didn't happen", () => {
    const start = new Date(now.getTime() - 15 * h);
    expect(shouldAutoComplete({ status: "PAID", startAt: start, hours: 2 }, now)).toBe(true); // ended 13 h ago
    expect(shouldAutoComplete({ status: "PAID", startAt: new Date(now.getTime() - 5 * h), hours: 2 }, now)).toBe(false);
    expect(shouldAutoComplete({ status: "CANCELLED", startAt: start, hours: 2 }, now)).toBe(false);
    expect(canReportNotHappened({ status: "PAID", startAt: new Date(now.getTime() - 5 * h), hours: 2 }, now)).toBe(true);
    expect(canReportNotHappened({ status: "PAID", startAt: new Date(now.getTime() + 5 * h), hours: 2 }, now)).toBe(false);
    expect(canReportNotHappened({ status: "PAID", startAt: start, hours: 2 }, now)).toBe(false);
  });
});
