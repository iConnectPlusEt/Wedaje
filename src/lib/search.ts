// Finding people: free-text search across the whole profile, and sorting. Pure functions, unit tested.
import { CATEGORIES, GOOD_TO_KNOW, isCategory } from "./constants";

type Searchable = {
  user: { name: string; createdAt: Date; photo?: string | null };
  profile: {
    bio: string; headline: string; interests: string; personality: string; favoriteSpots: string; occupation: string;
    areas: string; categories: string; languages: string; hourlyRate: number; goodToKnow?: string;
  };
  rating: number | null;
  reviewCount: number;
  completed: number;
  today?: boolean;
};

export const SORTS = { recommended: "Recommended", price: "Lowest price", rating: "Top rated", new: "Newest" } as const;
export type SortKey = keyof typeof SORTS;
export const isSort = (v: unknown): v is SortKey => typeof v === "string" && v in SORTS;

function haystack(c: Searchable): string {
  const p = c.profile;
  const cats = p.categories.split(",").filter(isCategory).flatMap((k) => [CATEGORIES[k].label, CATEGORIES[k].labelAm, CATEGORIES[k].detail, CATEGORIES[k].detailAm]);
  const tags = (p.goodToKnow ?? "").split(",").filter((k): k is keyof typeof GOOD_TO_KNOW => k in GOOD_TO_KNOW).map((k) => GOOD_TO_KNOW[k].label);
  return [c.user.name, p.headline, p.bio, p.interests, p.personality, p.favoriteSpots, p.occupation, p.areas, p.languages, ...cats, ...tags]
    .join(" ")
    .toLowerCase();
}

/** Every word in the query must appear somewhere in the profile. */
export function matchesSearch(c: Searchable, query: string | undefined): boolean {
  const words = (query ?? "").toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (!words.length) return true;
  const text = haystack(c);
  return words.every((w) => text.includes(w));
}

/** Recommended puts people with good reviews, completed meetings, a photo and a full profile first. */
function score(c: Searchable): number {
  const p = c.profile;
  const full = [p.headline, p.occupation, p.favoriteSpots, p.interests].filter(Boolean).length;
  return (c.reviewCount ? (c.rating ?? 0) * 2 : 0) + Math.min(c.completed, 10) * 0.3 + (c.user.photo ? 2 : 0) + full * 0.5 + (c.today ? 1 : 0);
}

export function sortCompanions<T extends Searchable>(list: T[], sort: SortKey = "recommended"): T[] {
  const out = [...list];
  if (sort === "price") return out.sort((a, b) => a.profile.hourlyRate - b.profile.hourlyRate);
  if (sort === "rating") return out.sort((a, b) => (b.reviewCount ? b.rating ?? 0 : -1) - (a.reviewCount ? a.rating ?? 0 : -1) || b.reviewCount - a.reviewCount);
  if (sort === "new") return out.sort((a, b) => b.user.createdAt.getTime() - a.user.createdAt.getTime());
  return out.sort((a, b) => score(b) - score(a));
}
