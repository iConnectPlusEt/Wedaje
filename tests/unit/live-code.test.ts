import { describe, expect, it } from "vitest";
import { currentLiveCode, liveCodeFor, liveCodeToSave } from "@/lib/live-code";

describe("live selfie code", () => {
  const now = new Date("2026-12-05T09:00:00Z");
  it("is 4 digits that never start with 0", () => {
    for (const id of ["a", "b", "c", "user-42", "cmxyz"]) expect(currentLiveCode(id, now)).toMatch(/^[1-9]\d{3}$/);
  });
  it("stays the same all day and differs per person", () => {
    expect(currentLiveCode("u1", now)).toBe(currentLiveCode("u1", new Date("2026-12-05T18:00:00Z")));
    const codes = new Set(["u1", "u2", "u3", "u4", "u5", "u6"].map((u) => currentLiveCode(u, now)));
    expect(codes.size).toBeGreaterThan(1);
  });
  it("changes on the next Addis day (21:00 UTC is midnight in Addis)", () => {
    expect(liveCodeFor("u1", "2026-12-05")).toBe(currentLiveCode("u1", new Date("2026-12-05T20:59:00Z")));
    expect(liveCodeFor("u1", "2026-12-06")).toBe(currentLiveCode("u1", new Date("2026-12-05T21:01:00Z")));
  });
  it("saves the code that was shown: today's or yesterday's, never one the browser made up", () => {
    const today = currentLiveCode("u1", now);
    const yesterday = liveCodeFor("u1", "2026-12-04");
    expect(liveCodeToSave("u1", today, now)).toBe(today);
    expect(liveCodeToSave("u1", yesterday, now)).toBe(yesterday);
    expect(liveCodeToSave("u1", "0000", now)).toBe(today);
    expect(liveCodeToSave("u1", liveCodeFor("u2", "2026-12-05"), now)).toBe(today);
  });
});
