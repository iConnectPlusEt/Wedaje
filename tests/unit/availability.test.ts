import { describe, expect, it } from "vitest";
import { availableToday, ethiopianTime, fitsAvailability, isAvailabilityFresh, openStarts } from "@/lib/availability";
import { parseAddisLocal } from "@/lib/time";

// 2027-05-08 is a Saturday (weekday 6).
const sat = (hhmm: string) => parseAddisLocal(`2027-05-08T${hhmm}`)!;
const slots = [{ weekday: 6, startMin: 14 * 60, endMin: 18 * 60 }];

describe("fitsAvailability", () => {
  it("accepts a meeting fully inside an open slot", () => {
    expect(fitsAvailability(slots, sat("14:00"), 2)).toBe(true);
    expect(fitsAvailability(slots, sat("16:00"), 2)).toBe(true);
  });
  it("rejects meetings that start before, run past, or fall on another day", () => {
    expect(fitsAvailability(slots, sat("13:00"), 2)).toBe(false);
    expect(fitsAvailability(slots, sat("17:00"), 2)).toBe(false);
    expect(fitsAvailability(slots, parseAddisLocal("2027-05-09T14:00")!, 1)).toBe(false);
  });
});

describe("openStarts and availableToday", () => {
  it("lists whole-hour starts at least 1 h ahead that leave room for the minimum length", () => {
    const now = sat("13:30");
    const starts = openStarts(slots, now, 1, 2).map((o) => o.value);
    expect(starts).toEqual(["2027-05-08T15:00", "2027-05-08T16:00"]);
    expect(availableToday(slots, now)).toBe(true);
    expect(availableToday(slots, sat("17:30"))).toBe(false);
  });
  it("finds the same weekday next week", () => {
    const starts = openStarts(slots, parseAddisLocal("2027-05-09T09:00")!, 7).map((o) => o.value);
    expect(starts[0]).toBe("2027-05-15T14:00");
  });
});

describe("isAvailabilityFresh", () => {
  it("is fresh for 14 days after confirming", () => {
    const now = new Date("2027-05-20T00:00:00Z");
    expect(isAvailabilityFresh(new Date("2027-05-10T00:00:00Z"), now)).toBe(true);
    expect(isAvailabilityFresh(new Date("2027-05-01T00:00:00Z"), now)).toBe(false);
    expect(isAvailabilityFresh(null, now)).toBe(false);
  });
});

describe("ethiopianTime", () => {
  it("counts hours from 6 am", () => {
    expect(ethiopianTime(sat("14:00"))).toBe("8 ሰዓት ከሰዓት");
    expect(ethiopianTime(sat("07:00"))).toBe("1 ሰዓት ጠዋት");
    expect(ethiopianTime(sat("12:00"))).toBe("6 ሰዓት ከሰዓት");
    expect(ethiopianTime(sat("19:30"))).toBe("1:30 ሰዓት ማታ");
  });
});
