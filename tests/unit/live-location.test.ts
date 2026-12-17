import { describe, expect, it } from "vitest";
import { locationAllowed, validCoord } from "@/lib/live-location";

const start = new Date("2027-05-10T10:00:00Z");
const b = { startAt: start, hours: 2, status: "IN_PROGRESS" };
const at = (min: number) => new Date(start.getTime() + min * 60_000);

describe("live location rules", () => {
  it("works only from 30 min before to 15 min after the scheduled meeting end", () => {
    expect(locationAllowed(b, at(-31))).toMatch(/starts 30 minutes/);
    expect(locationAllowed(b, at(-29))).toBeNull();
    expect(locationAllowed(b, at(134))).toBeNull();
    expect(locationAllowed(b, at(136))).toMatch(/ended/);
    expect(locationAllowed({ ...b, status: "CANCELLED" }, at(10))).toMatch(/only for meetings/);
  });
  it("keeps working for an hour after an SOS", () => {
    expect(locationAllowed(b, at(170), { sosAt: at(130) })).toBeNull();
    expect(locationAllowed(b, at(200), { sosAt: at(130) })).toMatch(/ended/);
  });
  it("at most one point every 30 seconds", () => {
    expect(locationAllowed(b, at(10), { lastAt: new Date(at(10).getTime() - 10_000) })).toBe("too-soon");
  });
  it("checks coordinates", () => {
    expect(validCoord(9.01, 38.75)).toBe(true);
    expect(validCoord(91, 38)).toBe(false);
    expect(validCoord("9", 38)).toBe(false);
  });
});
