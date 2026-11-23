import { describe, expect, it } from "vitest";
import { priceBooking } from "@/lib/pricing";

describe("priceBooking", () => {
  it("matches the business plan's local coffee example", () => {
    const p = priceBooking(500, 2);
    expect(p).toEqual({
      companionFee: 1000,
      serviceFee: 50,
      transportFee: 200,
      total: 1250,
      platformFee: 250,
      payout: 1000,
    });
    expect(p.platformFee + p.payout).toBe(p.total);
  });

  it("rejects invalid hours and rates", () => {
    expect(() => priceBooking(500, 0)).toThrow();
    expect(() => priceBooking(500, 1.5)).toThrow();
    expect(() => priceBooking(-1, 2)).toThrow();
  });
});
