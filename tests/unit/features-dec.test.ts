import { describe, expect, it } from "vitest";
import { bookingEvent, buildIcs, directionsLink, googleCalendarLink, icsText } from "@/lib/calendar";
import { ethiopianMobile, guestLinkOpen, guestPhoneVisible, parseGuest } from "@/lib/guest-rules";
import { generateInviteCode, inviteLink, normalizeInvite } from "@/lib/invites";
import { safetyText, notificationText } from "@/lib/notify/texts";

const booking = { id: "bk1", startAt: new Date("2026-12-10T07:00:00Z"), hours: 2, category: "COFFEE", venue: { name: "Tomoca, Piassa", address: "Churchill Ave\; near post office" } };

describe("calendar", () => {
  it("builds a valid .ics with escaped text, UTC times and a 1-hour reminder", () => {
    const ics = buildIcs(bookingEvent(booking, "Selam", "Coffee", "https://wedaj.netlify.app/"), new Date("2026-12-07T00:00:00Z"));
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("DTSTART:20261210T070000Z");
    expect(ics).toContain("DTEND:20261210T090000Z");
    expect(ics).toContain("SUMMARY:Coffee with Selam (Wedaj)");
    expect(ics).toContain(String.raw`LOCATION:Tomoca\, Piassa\, Churchill Ave\; near post office`);
    expect(ics).toContain("URL:https://wedaj.netlify.app/bookings/bk1");
    expect(ics).toContain("TRIGGER:-PT1H");
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(icsText("a\nb")).toBe("a\\nb");
  });
  it("makes Google Calendar and directions links", () => {
    const g = new URL(googleCalendarLink(bookingEvent(booking, "Selam", "Coffee", "https://x.test")));
    expect(g.searchParams.get("dates")).toBe("20261210T070000Z/20261210T090000Z");
    expect(g.searchParams.get("text")).toBe("Coffee with Selam (Wedaj)");
    expect(directionsLink({ lat: 9.03, lng: 38.74 })).toBe("https://www.google.com/maps/dir/?api=1&destination=9.030000,38.740000");
  });
});

describe("guest bookings", () => {
  it("accepts Ethiopian mobiles in any common form", () => {
    expect(ethiopianMobile("0911 22 33 44")).toBe("0911223344");
    expect(ethiopianMobile("+251 711-223344")).toBe("0711223344");
    expect(ethiopianMobile("0811223344")).toBeNull();
    expect(ethiopianMobile("+1 202 555 0100")).toBeNull();
  });
  it("needs a name, a phone and the guest's agreement", () => {
    expect(parseGuest({ name: "  Almaz ", phone: "0911223344", agreed: true })).toEqual({ guestName: "Almaz", guestPhone: "0911223344" });
    expect(parseGuest({ name: "A", phone: "0911223344", agreed: true })).toHaveProperty("error");
    expect(parseGuest({ name: "Almaz", phone: "12345", agreed: true })).toHaveProperty("error");
    expect(parseGuest({ name: "Almaz", phone: "0911223344", agreed: false })).toHaveProperty("error");
    expect(parseGuest({ name: "<script>", phone: "0911223344", agreed: true })).toHaveProperty("error");
  });
  it("shows the guest's phone to the local friend only around a confirmed meeting", () => {
    const b = { status: "PAID", startAt: new Date("2026-12-10T07:00:00Z"), hours: 2 };
    expect(guestPhoneVisible(b, new Date("2026-12-10T03:30:00Z"))).toBe(false);
    expect(guestPhoneVisible(b, new Date("2026-12-10T04:00:00Z"))).toBe(true);
    expect(guestPhoneVisible(b, new Date("2026-12-10T09:00:00Z"))).toBe(true);
    expect(guestPhoneVisible(b, new Date("2026-12-10T09:01:00Z"))).toBe(false);
    expect(guestPhoneVisible({ ...b, status: "REQUESTED" }, new Date("2026-12-10T06:00:00Z"))).toBe(false);
  });
  it("closes the guest link a day after the meeting", () => {
    const b = { startAt: new Date("2026-12-10T07:00:00Z"), hours: 2 };
    expect(guestLinkOpen(b, new Date("2026-12-11T09:00:00Z"))).toBe(true);
    expect(guestLinkOpen(b, new Date("2026-12-11T09:01:00Z"))).toBe(false);
  });
  it("names the guest and the payer in safety alerts", () => {
    const t = safetyText({ type: "SOS", raisedBy: "Almaz", raisedByPhone: "0911223344", bookedBy: { name: "Dawit", phone: "+14155550100" }, other: "Selam", adminUrl: "https://x/admin" });
    expect(t.body).toContain("From: Almaz (0911223344)");
    expect(t.body).toContain("Guest, booked by: Dawit (+14155550100)");
  });
  it("tells the payer when the guest arrives, in English and Amharic", () => {
    const e = { kind: "GUEST_CHECKED_IN" as const, bookingId: "bk1", guest: "Almaz", place: "Tomoca" };
    expect(notificationText(e, "en")).toEqual({ title: "Your guest has arrived ✓", body: "Almaz checked in at Tomoca.", url: "/bookings/bk1" });
    expect(notificationText(e, "am").body).toContain("Almaz");
  });
});

describe("invite codes", () => {
  it("are 6 characters without look-alike letters", () => {
    for (let i = 0; i < 200; i++) expect(generateInviteCode()).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
  });
  it("are read in any case, with stray spaces or dashes", () => {
    expect(normalizeInvite(" abc-23k ")).toBe("ABC23K");
    expect(normalizeInvite("ABC10K")).toBeNull(); // 1 and 0 are never used
    expect(normalizeInvite("")).toBeNull();
    expect(normalizeInvite(undefined)).toBeNull();
  });
  it("link to sign-up", () => {
    expect(inviteLink("https://wedaj.netlify.app/", "ABC23K")).toBe("https://wedaj.netlify.app/signup?invite=ABC23K");
  });
});
