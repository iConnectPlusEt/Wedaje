import { describe, expect, it } from "vitest";
import { validateBooking, type BookingRequest } from "@/lib/booking-rules";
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
    expect(validateBooking(base({ venue: { safeVenue: false } }))).toContain("Meetings can only happen at Safe Venue partners.");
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
    expect(validateBooking(base({ companion: womenOnly }))).toContain("This companion only meets women.");
    expect(validateBooking(base({ companion: womenOnly, customer: { ...base().customer, gender: "FEMALE" } }))).toEqual([]);
  });
  it("refuses double-booking the companion", () => {
    const companionBookings = [{ startAt: parseAddisLocal("2027-05-10T15:00")!, hours: 2, status: "PAID" }];
    expect(validateBooking(base({ companionBookings }))).toContain("The companion already has a booking at that time.");
    const cancelled = [{ ...companionBookings[0], status: "CANCELLED" }];
    expect(validateBooking(base({ companionBookings: cancelled }))).toEqual([]);
  });
  it("needs at least an hour's notice", () => {
    expect(validateBooking(base({ startAt: parseAddisLocal("2027-05-10T09:30")! }))).toContain("Book at least 1 hour ahead.");
  });
});
