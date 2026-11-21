import { describe, expect, it } from "vitest";
import { ageOn, latestBirthDate, parseBirthDate } from "@/lib/constants";

const today = new Date("2026-11-21T09:00:00Z");
describe("18 or older, to the day", () => {
  it("counts birthdays exactly", () => {
    expect(ageOn(new Date("2008-11-21"), today)).toBe(18);
    expect(ageOn(new Date("2008-11-22"), today)).toBe(17);
  });
  it("refuses someone who is 17 years and 364 days old", () => {
    expect(parseBirthDate("2008-11-22", today)).toEqual({ error: "You must be 18 or older to use Wedaj." });
    expect(parseBirthDate("2008-12-31", today)).toHaveProperty("error");
  });
  it("accepts someone who turns 18 today", () => expect(parseBirthDate("2008-11-21", today)).toHaveProperty("date"));
  it("refuses impossible dates", () => {
    expect(parseBirthDate("2001-02-30", today)).toHaveProperty("error");
    expect(parseBirthDate("", today)).toHaveProperty("error");
  });
  it("the date picker stops at 18 years ago today", () => expect(latestBirthDate(today)).toBe("2008-11-21"));
});
