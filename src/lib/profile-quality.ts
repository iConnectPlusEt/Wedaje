// A companion goes live only with a real photo and a real bio, so the catalogue never looks empty or fake.
// Pure functions: no database access, so they are easy to test.

export const MIN_BIO_CHARS = 60;
export const MIN_BIO_CHARS_ETHIOPIC = 40; // Ge'ez letters are syllables, so the same text is shorter
export const MIN_BIO_WORDS = 8;

const KEYBOARD_RUNS = ["qwert", "werty", "asdf", "sdfg", "dfgh", "fghj", "ghjk", "hjkl", "zxcv", "xcvb", "cvbn", "vbnm", "uiop", "1234", "2345"];
const ETHIOPIC = /[ሀ-᎟ⶀ-⷟꬀-꬯]/gu;
const LATIN = /[a-z]/g;

/** True when the text looks like keyboard mashing rather than real words. Ge'ez text is never judged on letters. */
export function looksLikeGibberish(text: string): boolean {
  const s = text.toLowerCase();
  if (/(.)\1{4,}/u.test(s)) return true; // "aaaaa", "!!!!!"
  const words = s.split(/\s+/).filter(Boolean);
  if (words.length >= 4 && new Set(words).size / words.length < 0.4) return true; // "hi hi hi hi hi"
  const ethiopic = (s.match(ETHIOPIC) ?? []).length;
  const latin = (s.match(LATIN) ?? []).join("");
  if (ethiopic >= latin.length) return false;
  const compact = s.replace(/[^a-z0-9]/g, "");
  if (KEYBOARD_RUNS.some((r) => compact.includes(r))) return true;
  if (latin.length >= 20) {
    const vowels = (latin.match(/[aeiouy]/g) ?? []).length / latin.length;
    if (vowels < 0.2 || vowels > 0.7) return true;
  }
  // Long words with no vowels at all ("xkcdfgt")
  if (words.filter((w) => /^[a-z]{6,}$/.test(w) && !/[aeiouy]/.test(w)).length >= 2) return true;
  return false;
}

export type BioProblem = "short" | "words" | "gibberish";

export function bioProblem(bio: string): BioProblem | null {
  const text = bio.trim();
  const ethiopic = (text.match(ETHIOPIC) ?? []).length > text.length / 3;
  if (text.length < (ethiopic ? MIN_BIO_CHARS_ETHIOPIC : MIN_BIO_CHARS)) return "short";
  if (text.split(/\s+/).filter(Boolean).length < MIN_BIO_WORDS) return "words";
  if (looksLikeGibberish(text)) return "gibberish";
  return null;
}

export type Missing = "photo" | "bio" | "id";
export type ProfileStatus = "DRAFT" | "REVIEW" | "LIVE" | "PAUSED";

/** Set PROFILE_PHOTO_REQUIRED=false only for the fictional demo data and tests (demo people have no photos). */
export function photoRequired(): boolean {
  return process.env.PROFILE_PHOTO_REQUIRED !== "false";
}

export function profileReady(p: { bio: string; hasApprovedPhoto: boolean }, needPhoto = photoRequired()): boolean {
  return (p.hasApprovedPhoto || !needPhoto) && bioProblem(p.bio) === null;
}

/**
 * One status for the companion dashboard. Being listed depends only on the ID check, availability and fees;
 * a missing photo or a short bio are tips ("missing"), never a reason to hide someone.
 */
export function profileStatus(p: {
  bio: string; hasApprovedPhoto: boolean; hasPendingPhoto: boolean; verification: string; available: boolean; feeOverdue?: boolean;
}): { status: ProfileStatus; missing: Missing[] } {
  const missing: Missing[] = [];
  if (!p.hasApprovedPhoto && !p.hasPendingPhoto) missing.push("photo");
  if (bioProblem(p.bio)) missing.push("bio");
  if (p.verification === "NONE" || p.verification === "REJECTED") return { status: "DRAFT", missing: ["id", ...missing] };
  if (p.verification !== "APPROVED") return { status: "REVIEW", missing };
  if (!p.available || p.feeOverdue) return { status: "PAUSED", missing };
  return { status: "LIVE", missing };
}
