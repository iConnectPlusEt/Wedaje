import { describe, expect, it } from "vitest";
import { ADDIS, checkinProblem, distanceMeters, googleMapsLink, inAddis, isShortMapsLink, parseGoogleMapsUrl, validLatLng } from "@/lib/geo";

describe("distanceMeters", () => {
  it("is zero for the same point and about 111 km per degree of latitude", () => {
    expect(distanceMeters(ADDIS, ADDIS)).toBe(0);
    expect(distanceMeters({ lat: 9, lng: 38.76 }, { lat: 10, lng: 38.76 })).toBeGreaterThan(110_000);
    expect(distanceMeters({ lat: 9, lng: 38.76 }, { lat: 10, lng: 38.76 })).toBeLessThan(112_000);
  });
  it("measures a short walk in Addis", () => {
    const d = distanceMeters({ lat: 9.0108, lng: 38.7613 }, { lat: 9.0118, lng: 38.7613 });
    expect(Math.round(d)).toBe(111);
  });
});

describe("parseGoogleMapsUrl", () => {
  it("prefers the exact pin over the map centre and reads the place name", () => {
    const r = parseGoogleMapsUrl("https://www.google.com/maps/place/Tomoca+Coffee/@9.0301,38.7520,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d9.0300!4d38.7525");
    expect(r).toEqual({ lat: 9.03, lng: 38.7525, name: "Tomoca Coffee" });
  });
  it("reads ?q= and ?query= coordinates", () => {
    expect(parseGoogleMapsUrl("https://maps.google.com/?q=9.03,38.75")).toEqual({ lat: 9.03, lng: 38.75 });
    expect(parseGoogleMapsUrl("https://www.google.com/maps/search/?api=1&query=9.01%2C38.76")).toEqual({ lat: 9.01, lng: 38.76 });
  });
  it("falls back to the @centre", () => {
    expect(parseGoogleMapsUrl("https://www.google.com/maps/@9.02,38.74,15z")).toEqual({ lat: 9.02, lng: 38.74 });
  });
  it("rejects other websites and links without coordinates", () => {
    expect(parseGoogleMapsUrl("https://evil.example/maps/@9.02,38.74,15z")).toBeNull();
    expect(parseGoogleMapsUrl("https://www.google.com/maps/place/Somewhere")).toBeNull();
    expect(parseGoogleMapsUrl("not a link")).toBeNull();
  });
});

describe("helpers", () => {
  it("detects short links, Addis bounds, valid coordinates and builds a Maps link", () => {
    expect(isShortMapsLink("https://maps.app.goo.gl/AbCd123")).toBe(true);
    expect(isShortMapsLink("https://example.com/AbCd123")).toBe(false);
    expect(inAddis(ADDIS)).toBe(true);
    expect(inAddis({ lat: 51.5, lng: -0.12 })).toBe(false);
    expect(validLatLng("9.01", "38.76")).toEqual({ lat: 9.01, lng: 38.76 });
    expect(validLatLng("abc", "38.76")).toBeNull();
    expect(validLatLng(95, 38)).toBeNull();
    expect(googleMapsLink({ lat: 9.01, lng: 38.76 })).toBe("https://www.google.com/maps/search/?api=1&query=9.010000,38.760000");
  });
});

describe("checkinProblem", () => {
  const partner = { partner: true, checkinCode: "ABC234", lat: 9.0108, lng: 38.7613 };
  const place = { partner: false, checkinCode: "ZZZ999", lat: 9.0108, lng: 38.7613 };
  it("accepts the counter code at partner venues, never at public places", () => {
    expect(checkinProblem(partner, { code: " abc234 " })).toBeNull();
    expect(checkinProblem(partner, { code: "WRONG1" })).toMatch(/doesn't match/);
    expect(checkinProblem(place, { code: "ZZZ999" })).toMatch(/doesn't match/); // nobody posts a code at a public place
  });
  it("accepts a phone location close to the place and rejects one far away", () => {
    expect(checkinProblem(place, { lat: 9.0115, lng: 38.7613 })).toBeNull(); // about 80 m
    expect(checkinProblem(place, { lat: 9.03, lng: 38.7613 })).toMatch(/about 2\d{3} m away/);
    expect(checkinProblem(partner, { lat: 9.0109, lng: 38.7613 })).toBeNull();
  });
  it("asks for location or a code when nothing usable was sent", () => {
    expect(checkinProblem(place, {})).toMatch(/location/);
    expect(checkinProblem({ ...partner, lat: null, lng: null }, { lat: 9.01, lng: 38.76 })).toMatch(/venue code/);
  });
});
