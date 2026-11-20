import { describe, expect, it } from "vitest";
import { ageFrom, GOOD_TO_KNOW_KEYS } from "@/lib/constants";
import { matchesSearch, sortCompanions } from "@/lib/search";

describe("rich profiles", () => {
  it("shows an age from the birth year", () => {
    expect(ageFrom(2000, new Date("2026-11-21"))).toBe(26);
    expect(ageFrom(null)).toBeNull();
  });
  it("has good-to-know tags", () => expect(GOOD_TO_KNOW_KEYS.length).toBeGreaterThan(5));
});

const c = (name: string, o: Partial<{ bio: string; headline: string; interests: string; favoriteSpots: string; occupation: string; areas: string; hourlyRate: number }> = {}, extra: Partial<{ rating: number | null; reviewCount: number; completed: number; createdAt: Date; active: string | null }> = {}) => ({
  user: { name, createdAt: extra.createdAt ?? new Date("2026-01-01") },
  profile: { bio: "", headline: "", interests: "", personality: "", favoriteSpots: "", occupation: "", areas: "Bole", categories: "COFFEE", languages: "Amharic", hourlyRate: 500, ...o },
  rating: extra.rating ?? null, reviewCount: extra.reviewCount ?? 0, completed: extra.completed ?? 0, active: extra.active ?? null,
});

describe("search", () => {
  it("finds words anywhere in the profile, any case, all words must match", () => {
    const hanna = c("Hanna", { bio: "I love the National Museum", favoriteSpots: "Tomoca" });
    expect(matchesSearch(hanna, "museum")).toBe(true);
    expect(matchesSearch(hanna, "TOMOCA museum")).toBe(true);
    expect(matchesSearch(hanna, "hanna")).toBe(true);
    expect(matchesSearch(hanna, "football")).toBe(false);
    expect(matchesSearch(hanna, "")).toBe(true);
  });
  it("matches Amharic category names", () => {
    expect(matchesSearch(c("Abel"), "ቡና")).toBe(true);
  });
  it("sorts by price and rating", () => {
    const list = [c("A", { hourlyRate: 700 }, { rating: 4.0, reviewCount: 3 }), c("B", { hourlyRate: 400 }), c("C", { hourlyRate: 500 }, { rating: 5, reviewCount: 2 })];
    expect(sortCompanions(list, "price").map((x) => x.user.name)).toEqual(["B", "C", "A"]);
    expect(sortCompanions(list, "rating").map((x) => x.user.name)).toEqual(["C", "A", "B"]);
  });
});

import { profileStrength } from "@/lib/profile-strength";
describe("profile strength", () => {
  const empty = { headline: "", bio: "short", birthYear: null, occupation: "", interests: "", favoriteSpots: "", idealMeetup: "", goodToKnow: "" };
  it("lists what is missing, photos first", () => {
    const s = profileStrength(empty, false, 0);
    expect(s.done).toBe(0);
    expect(s.missing[0]).toMatch(/main photo/);
  });
  it("is 100% when everything is filled in", () => {
    const full = { headline: "h", bio: "x".repeat(130), birthYear: 1999, occupation: "o", interests: "i", favoriteSpots: "f", idealMeetup: "m", goodToKnow: "PHOTOS" };
    expect(profileStrength(full, true, 2).percent).toBe(100);
  });
});
