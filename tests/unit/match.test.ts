import { describe, expect, it } from "vitest";
import { hasPrefs, matchScore, rankForYou, type Candidate, type Prefs } from "@/lib/match";

const none: Prefs = { likes: "", interests: "", prefLanguages: "", prefArea: null, budget: null };
const selam: Candidate = { id: "s", categories: "MUSEUM,GUIDE", interests: "art,history", personality: "", bio: "Art student. Galleries and the National Museum.", languages: "Amharic,English", areas: "Piassa,Arat Kilo", hourlyRate: 450 };
const kidus: Candidate = { id: "k", categories: "FITNESS,GAMES", interests: "football,gym", personality: "", bio: "Football fan and gym regular.", languages: "Amharic", areas: "Bole", hourlyRate: 400 };
const museumFan: Prefs = { likes: "MUSEUM", interests: "history", prefLanguages: "English", prefArea: "Piassa", budget: 500 };

describe("matching", () => {
  it("knows when someone set preferences", () => {
    expect(hasPrefs(none)).toBe(false);
    expect(hasPrefs(museumFan)).toBe(true);
  });
  it("shared activities, interests, language, area and budget score higher", () => {
    const a = matchScore(museumFan, selam);
    const b = matchScore(museumFan, kidus);
    expect(a.score).toBeGreaterThan(b.score);
    expect(a.score).toBeGreaterThanOrEqual(90);
    expect(a.reasons[0].text.en).toBe("You both like museums and art");
  });
  it("no shared language caps the score", () => {
    expect(matchScore({ ...none, likes: "FITNESS", prefLanguages: "English" }, kidus).score).toBeLessThanOrEqual(20);
  });
  it("budget only adds points", () => {
    const over = matchScore({ ...none, likes: "MUSEUM", budget: 300 }, selam);
    const within = matchScore({ ...none, likes: "MUSEUM", budget: 600 }, selam);
    expect(within.score - over.score).toBe(10);
    expect(over.score).toBeGreaterThan(0);
  });
  it("ranks everyone, best first, and keeps the order when nothing is set", () => {
    const items = [{ candidate: kidus }, { candidate: selam }];
    expect(rankForYou(items, museumFan).map((x) => x.candidate.id)).toEqual(["s", "k"]);
    expect(rankForYou(items, none).map((x) => x.candidate.id)).toEqual(["k", "s"]);
  });
});
