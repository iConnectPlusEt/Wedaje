import { describe, expect, it } from "vitest";
import { parseActivityPrices, priceBooking, priceFor, validRate } from "@/lib/pricing";

describe("free pricing", () => {
  it("any whole price from 50 ETB, no steps", () => {
    expect(validRate(50)).toBe(true);
    expect(validRate(375)).toBe(true);
    expect(validRate(49)).toBe(false);
    expect(validRate(12.5)).toBe(false);
  });
  it("an activity can have its own price, or pay what you want", () => {
    const p = { hourlyRate: 375, activityPrices: JSON.stringify({ COFFEE: 250, EVENT: 0 }) };
    expect(priceFor(p, "COFFEE")).toBe(250);
    expect(priceFor(p, "EVENT")).toBe(0);
    expect(priceFor(p, "GUIDE")).toBe(375);
    expect(parseActivityPrices("not json")).toEqual({});
    expect(parseActivityPrices('{"COFFEE":-3,"GUIDE":20}')).toEqual({});
  });
  it("pay what you want means no fixed fee", () => {
    expect(priceBooking(0, 2).companionFee).toBe(0);
    expect(priceBooking(250, 2).companionFee).toBe(500);
    expect(() => priceBooking(-1, 2)).toThrow();
  });
});
