// "For you": how well a local friend fits what a customer told us they like (plus what they saved and booked).
// Pure functions, so they can be tested. Only activities, interests, languages, area and budget count:
// never gender, age or looks.
import { CATEGORIES, isCategory, type CategoryKey } from "./constants";

/** Interests people can tap on "What do you like?". `words` are matched in a local friend's interests and bio. */
export const INTERESTS = [
  { key: "football", en: "Football", am: "እግር ኳስ", words: ["football", "soccer", "arsenal", "chelsea", "ኳስ"] },
  { key: "music", en: "Music", am: "ሙዚቃ", words: ["music", "jazz", "concert", "ሙዚቃ"] },
  { key: "history", en: "History", am: "ታሪክ", words: ["history", "museum", "lucy", "heritage", "ታሪክ"] },
  { key: "art", en: "Art", am: "ጥበብ", words: ["art", "gallery", "painting", "ጥበብ"] },
  { key: "food", en: "Food", am: "ምግብ", words: ["food", "kitfo", "tibs", "restaurant", "cook", "ምግብ"] },
  { key: "coffee", en: "Coffee", am: "ቡና", words: ["coffee", "macchiato", "buna", "ቡና"] },
  { key: "tech", en: "Tech", am: "ቴክኖሎጂ", words: ["tech", "software", "developer", "phone", "computer"] },
  { key: "nature", en: "Nature", am: "ተፈጥሮ", words: ["nature", "hike", "hiking", "entoto", "walk", "park"] },
  { key: "faith", en: "Church & faith", am: "እምነት", words: ["church", "faith", "mosque", "orthodox", "ቤተ ክርስቲያን"] },
  { key: "business", en: "Business", am: "ንግድ", words: ["business", "startup", "entrepreneur", "ንግድ"] },
  { key: "films", en: "Films", am: "ፊልም", words: ["film", "movie", "cinema", "ፊልም"] },
  { key: "fitness", en: "Fitness", am: "ስፖርት", words: ["gym", "running", "fitness", "runner", "ስፖርት"] },
  { key: "books", en: "Books", am: "መጻሕፍት", words: ["book", "reading", "library", "መጽሐፍ"] },
  { key: "languages", en: "Languages", am: "ቋንቋ", words: ["language", "english", "amharic", "french", "ቋንቋ"] },
] as const;
export type InterestKey = (typeof INTERESTS)[number]["key"];

export type Prefs = {
  likes: string; interests: string; prefLanguages: string; prefArea: string | null; budget: number | null;
  /** Categories and people from what they saved, messaged or booked before (quiet learning). */
  pastCategories?: string[]; savedIds?: string[];
};
export type Candidate = {
  id: string;
  categories: string; interests: string; personality: string; bio: string; headline?: string;
  languages: string; areas: string; hourlyRate: number; ready?: boolean;
};
export type Reason = { kind: "activity" | "interest" | "language" | "area" | "budget" | "saved"; text: { en: string; am: string } };

const list = (s: string | null | undefined) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);

export function hasPrefs(p: Pick<Prefs, "likes" | "interests" | "prefLanguages" | "prefArea" | "budget">): boolean {
  return !!(list(p.likes).length || list(p.interests).length || list(p.prefLanguages).length || p.prefArea || p.budget);
}

/** 0–100 plus the reasons, best first. */
export function matchScore(p: Prefs, c: Candidate): { score: number; reasons: Reason[] } {
  const reasons: Reason[] = [];
  let score = 0;

  const likes = list(p.likes).filter(isCategory) as CategoryKey[];
  const theirs = new Set(list(c.categories));
  const sharedActs = likes.filter((k) => theirs.has(k));
  if (likes.length) score += Math.round(40 * Math.min(1, sharedActs.length / Math.min(likes.length, 3)));
  if (sharedActs[0]) {
    const k = sharedActs[0];
    reasons.push({ kind: "activity", text: { en: `You both like ${CATEGORIES[k].label.toLowerCase()}`, am: `ሁለታችሁም ${CATEGORIES[k].labelAm} ትወዳላችሁ` } });
  }

  const text = [c.interests, c.personality, c.bio, c.headline ?? ""].join(" ").toLowerCase();
  const wanted = list(p.interests).map((k) => INTERESTS.find((i) => i.key === k)).filter((i): i is (typeof INTERESTS)[number] => !!i);
  const sharedInt = wanted.filter((i) => i.words.some((w) => text.includes(w)));
  if (wanted.length) score += Math.round(25 * Math.min(1, sharedInt.length / Math.min(wanted.length, 2)));
  if (sharedInt[0]) {
    reasons.push({ kind: "interest", text: { en: `Also into ${sharedInt[0].en.toLowerCase()}`, am: `${sharedInt[0].am} ይወዳሉ` } });
  }

  const langs = list(p.prefLanguages);
  const sharedLang = langs.find((l) => list(c.languages).includes(l));
  if (sharedLang) {
    score += 10;
    if (sharedLang !== "Amharic") reasons.push({ kind: "language", text: { en: `Speaks ${sharedLang}`, am: `${sharedLang} ይናገራሉ` } });
  }

  if (p.prefArea && list(c.areas).includes(p.prefArea)) {
    score += 10;
    reasons.push({ kind: "area", text: { en: `Meets in ${p.prefArea}`, am: `በ${p.prefArea} ይገናኛሉ` } });
  }
  if (p.budget && c.hourlyRate <= p.budget) {
    score += 10;
    reasons.push({ kind: "budget", text: { en: "Within your budget", am: "በበጀትዎ ውስጥ" } });
  }

  const past = new Set(p.pastCategories ?? []);
  if ([...theirs].some((k) => past.has(k))) score += 5;
  if (p.savedIds?.includes(c.id)) {
    score += 5;
    reasons.unshift({ kind: "saved", text: { en: "You saved them", am: "አስቀምጠዋቸዋል" } });
  }
  if (c.ready) score += 5;

  // A local friend who speaks none of the customer's languages can't be a good match.
  if (langs.length && !sharedLang) score = Math.min(score, 20);
  return { score: Math.min(100, score), reasons };
}

/** Sorts by score (stable for equal scores), keeping everyone in the list. */
export function rankForYou<T extends { candidate: Candidate }>(items: T[], p: Prefs): (T & { match: ReturnType<typeof matchScore> })[] {
  return items
    .map((it, i) => ({ ...it, match: matchScore(p, it.candidate), i }))
    .sort((a, b) => b.match.score - a.match.score || a.i - b.i)
    .map((r) => { const { i, ...rest } = r; void i; return rest as T & { match: ReturnType<typeof matchScore> }; });
}
