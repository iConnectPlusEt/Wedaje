import { describe, expect, it } from "vitest";
import { requestExpiry, validateBooking, type BookingRequest } from "@/lib/booking-rules";
import { parseAddisLocal } from "@/lib/time";

const now = parseAddisLocal("2027-05-10T09:00")!;

function base(overrides: Partial<BookingRequest> = {}): BookingRequest {
  return {
    customer: { id: "c1", role: "CUSTOMER", gender: "MALE", verificationStatus: "APPROVED", banned: false },
    companion: {
      id: "k1",
      role: "COMPANION",
      gender: "FEMALE",
      verificationStatus: "APPROVED",
      banned: false,
      profile: { categories: "COFFEE,GUIDE", womenOnly: false, available: true },
    },
    venue: { safeVenue: true },
    category: "COFFEE",
    startAt: parseAddisLocal("2027-05-10T14:00")!,
    hours: 2,
    now,
    companionBookings: [],
    ...overrides,
  };
}

describe("validateBooking", () => {
  it("accepts a valid daytime coffee booking", () => {
    expect(validateBooking(base())).toEqual([]);
  });
  it("enforces the category minimum", () => {
    expect(validateBooking(base({ category: "GUIDE", hours: 2 }))).toContain("This service needs at least 3 hour(s).");
  });
  it("requires meetings to end by 9 pm Addis time", () => {
    expect(validateBooking(base({ startAt: parseAddisLocal("2027-05-10T20:00")!, hours: 2 }))).toContain("Meetings must end by 9:00 pm.");
    expect(validateBooking(base({ startAt: parseAddisLocal("2027-05-10T19:00")!, hours: 2 }))).toEqual([]);
  });
  it("refuses early-morning starts", () => {
    expect(validateBooking(base({ startAt: parseAddisLocal("2027-05-11T06:00")!, hours: 2 }))).toContain("Meetings can start from 8:00 am.");
  });
  it("requires a Safe Venue", () => {
    expect(validateBooking(base({ venue: { safeVenue: false } }))).toContain("This place is not available for meetings.");
    expect(validateBooking(base({ venue: null }))).toContain("Choose a venue.");
  });
  it("blocks unverified or banned customers", () => {
    const c = base().customer;
    expect(validateBooking(base({ customer: { ...c, verificationStatus: "PENDING" } }))).toContain("Verify your ID before booking.");
    expect(validateBooking(base({ customer: { ...c, banned: true } }))).toContain("Your account is suspended.");
  });
  it("respects a companion's women-only setting", () => {
    const k = base().companion;
    const womenOnly = { ...k, profile: { ...k.profile!, womenOnly: true } };
    expect(validateBooking(base({ companion: womenOnly }))).toContain("This local friend only meets women.");
    expect(validateBooking(base({ companion: womenOnly, customer: { ...base().customer, gender: "FEMALE" } }))).toEqual([]);
  });
  it("refuses double-booking the companion", () => {
    const companionBookings = [{ startAt: parseAddisLocal("2027-05-10T15:00")!, hours: 2, status: "PAID" }];
    expect(validateBooking(base({ companionBookings }))).toContain("The local friend already has a booking at that time.");
    const cancelled = [{ ...companionBookings[0], status: "CANCELLED" }];
    expect(validateBooking(base({ companionBookings: cancelled }))).toEqual([]);
  });
  it("needs at least an hour's notice", () => {
    expect(validateBooking(base({ startAt: parseAddisLocal("2027-05-10T09:30")! }))).toContain("Book at least 1 hour ahead.");
  });
});

describe("public places added on the map", () => {
  it("are allowed unless the companion meets only at partner venues", () => {
    expect(validateBooking(base({ venue: { safeVenue: true, partner: false } }))).toEqual([]);
    const partnerOnly = base({ venue: { safeVenue: true, partner: false } });
    partnerOnly.companion = { ...partnerOnly.companion, profile: { ...partnerOnly.companion.profile!, publicPlaces: false } };
    expect(validateBooking(partnerOnly)).toContain("This local friend meets only at partner venues.");
    const atPartner = { ...partnerOnly, venue: { safeVenue: true, partner: true } };
    expect(validateBooking(atPartner)).toEqual([]);
  });
});

describe("places the safety team has not checked yet", () => {
  it("allow daytime meetings only", () => {
    const req = base({ venue: { safeVenue: true, partner: false, checked: false } });
    const errs = validateBooking(req);
    // base() books in the afternoon; move it into the evening
    const evening = { ...req, startAt: new Date(req.startAt.getTime() + 3 * 3600_000) };
    expect(errs.filter((e) => e.includes("6:00 pm"))).toEqual([]);
    expect(validateBooking(evening).some((e) => e.includes("6:00 pm"))).toBe(true);
    expect(validateBooking({ ...evening, venue: { safeVenue: true, partner: false, checked: true } }).some((e) => e.includes("6:00 pm"))).toBe(false);
  });
});

describe("open times and request expiry", () => {
  it("only accepts times inside the companion's open slots", () => {
    // base() is Monday 2027-05-10 14:00 for 2 h (weekday 1)
    const withSlots = (slots: { weekday: number; startMin: number; endMin: number }[]) => {
      const r = base();
      r.companion = { ...r.companion, profile: { ...r.companion.profile!, slots } };
      return validateBooking(r);
    };
    expect(withSlots([{ weekday: 1, startMin: 13 * 60, endMin: 17 * 60 }])).toEqual([]);
    expect(withSlots([{ weekday: 1, startMin: 15 * 60, endMin: 18 * 60 }])).toContain("Pick one of the local friend's open times.");
    expect(withSlots([])).toContain("This local friend hasn't set open times yet.");
  });
  it("expires after 12 hours, or 1 hour before a sooner start", () => {
    const now = new Date("2027-05-01T08:00:00Z");
    expect(requestExpiry(now, new Date("2027-05-05T08:00:00Z")).toISOString()).toBe("2027-05-01T20:00:00.000Z");
    expect(requestExpiry(now, new Date("2027-05-01T12:00:00Z")).toISOString()).toBe("2027-05-01T11:00:00.000Z");
  });
});
