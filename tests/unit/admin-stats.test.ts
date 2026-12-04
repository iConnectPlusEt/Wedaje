import { describe, expect, it } from "vitest";
import { change, countByDay, dayKey, dayKeys, outcomes, parseRange, periodStart, topActivities } from "@/lib/admin-stats";

describe("admin overview numbers", () => {
  it("counts a day in Addis time, not UTC", () => {
    // 22:30 UTC on 3 Dec is 01:30 on 4 Dec in Addis.
    expect(dayKey(new Date("2026-12-03T22:30:00Z"))).toBe("2026-12-04");
    expect(dayKey(new Date("2026-12-03T20:59:00Z"))).toBe("2026-12-03");
  });

  it("lists the last N days, oldest first, ending today", () => {
    const keys = dayKeys(7, new Date("2026-12-04T09:00:00Z"));
    expect(keys).toHaveLength(7);
    expect(keys[0]).toBe("2026-11-28");
    expect(keys[6]).toBe("2026-12-04");
  });

  it("starts the period at Addis midnight of the first charted day", () => {
    const now = new Date("2026-12-04T09:00:00Z");
    // 7 days ending 4 Dec start at 00:00 Addis on 28 Nov = 21:00 UTC on 27 Nov.
    expect(periodStart(7, now).toISOString()).toBe("2026-11-27T21:00:00.000Z");
    expect(dayKey(periodStart(7, now))).toBe(dayKeys(7, now)[0]);
  });

  it("buckets dates by day and ignores ones outside the range", () => {
    const keys = ["2026-12-02", "2026-12-03", "2026-12-04"];
    const dates = ["2026-12-02T08:00:00Z", "2026-12-04T01:00:00Z", "2026-12-04T10:00:00Z", "2026-11-01T10:00:00Z"].map((d) => new Date(d));
    expect(countByDay(dates, keys)).toEqual([1, 0, 2]);
  });

  it("gives a percent change, or nothing when the earlier period was empty", () => {
    expect(change(15, 10)).toBe(50);
    expect(change(5, 10)).toBe(-50);
    expect(change(3, 0)).toBeNull();
  });

  it("only accepts the offered ranges", () => {
    expect(parseRange("7")).toBe(7);
    expect(parseRange("90")).toBe(90);
    expect(parseRange("365")).toBe(30);
    expect(parseRange(undefined)).toBe(30);
  });

  it("groups booking statuses into outcomes, and unknown ones into Other", () => {
    const rows = outcomes(["COMPLETED", "ENDED_EARLY", "DECLINED", "REQUESTED", "CANCELLED_BEFORE_START", "WEIRD"]);
    const n = Object.fromEntries(rows.map((r) => [r.label, r.n]));
    expect(n["Met"]).toBe(2);
    expect(n["Declined"]).toBe(1);
    expect(n["Waiting for an answer"]).toBe(1);
    expect(n["Cancelled"]).toBe(1);
    expect(n["Other"]).toBe(1);
  });

  it("ranks activities and folds the tail into one row", () => {
    const rows = topActivities(["COFFEE", "COFFEE", "GUIDE", "FOOD", "EVENT"], 2);
    expect(rows).toEqual([
      { label: "Coffee and conversation", n: 2 },
      { label: "Event plus-one", n: 1 },
      { label: "Other activities", n: 2 },
    ]);
  });
});
