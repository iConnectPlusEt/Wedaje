import { describe, expect, it } from "vitest";
import { makeVenueCode, verifySetupCode } from "@/lib/admin-setup";

describe("verifySetupCode", () => {
  const code = "correct-horse-battery-1234";
  it("accepts the exact code (trimmed)", () => expect(verifySetupCode(code, ` ${code} `)).toBe(true));
  it("rejects a wrong code", () => expect(verifySetupCode(code, "wrong-horse-battery-12345")).toBe(false));
  it("rejects different lengths", () => expect(verifySetupCode(code, "short")).toBe(false));
  it("never matches when no code is configured", () => {
    expect(verifySetupCode(undefined, "")).toBe(false);
    expect(verifySetupCode("", "")).toBe(false);
  });
  it("refuses weak configured codes", () => expect(verifySetupCode("abc", "abc")).toBe(false));
});

describe("makeVenueCode", () => {
  it("is 6 characters without look-alikes", () => {
    for (let i = 0; i < 200; i++) expect(makeVenueCode()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });
});
