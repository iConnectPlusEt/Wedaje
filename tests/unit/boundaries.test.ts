import { describe, expect, it } from "vitest";
import { validateBooking, type BookingRequest } from "@/lib/booking-rules";
import { validName } from "@/lib/constants";
import { parseAddisLocal } from "@/lib/time";

const now = parseAddisLocal("2027-05-10T09:00")!;
const req = (profile: Record<string, unknown>, start: string, hours: number): BookingRequest => ({
  customer: { id: "c1", role: "CUSTOMER", gender: "MALE", verificationStatus: "APPROVED", banned: false },
  companion: { id: "k1", role: "COMPANION", gender: "FEMALE", verificationStatus: "APPROVED", banned: false,
    profile: { categories: "COFFEE", womenOnly: false, available: true, ...profile } },
  venue: { safeVenue: true }, category: "COFFEE", startAt: parseAddisLocal(start)!, hours, now, companionBookings: [],
});

describe("companion boundaries", () => {
  it("daytime only: meetings end by 6 pm", () => {
    expect(validateBooking(req({ daytimeOnly: true }, "2027-05-10T16:00", 2))).toEqual([]);
    expect(validateBooking(req({ daytimeOnly: true }, "2027-05-10T17:00", 2))).toContain("This local friend meets only in the daytime, ending by 6:00 pm.");
    expect(validateBooking(req({}, "2027-05-10T17:00", 2))).toEqual([]);
  });
  it("longest meeting", () => {
    expect(validateBooking(req({ maxHours: 2 }, "2027-05-10T12:00", 2))).toEqual([]);
    expect(validateBooking(req({ maxHours: 2 }, "2027-05-10T12:00", 3))).toContain("This local friend meets for at most 2 hour(s) at a time.");
  });
});

describe("names", () => {
  it("allows letters, spaces, hyphens and apostrophes in any script", () => {
    for (const n of ["Hanna", "Mary-Jane", "O'Neil", "ሐና", "Abebe Kebede"]) expect(validName(n)).toBe(true);
    for (const n of ["x", "Hanna123", "<b>", "@hanna", "0911223344"]) expect(validName(n)).toBe(false);
  });
});
