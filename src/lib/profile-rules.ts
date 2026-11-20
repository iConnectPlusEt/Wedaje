// Checks for what people type into public profiles. Pure functions, so the form can run them in the
// browser before sending (no lost photo or typing) and the server runs the same checks again.
import { MIN_AGE } from "./constants";

export const BIO_MIN_CHARS = 40;
export const BIO_MIN_WORDS = 6;

const LATIN = /[a-z]/i;
const ETHIOPIC = /[ሀ-፿]/;

/** True when Latin-script text looks like keyboard mashing ("asdfghjkl", "fjfjfjfj", "yyyyyyyy"). */
export function looksLikeGibberish(text: string): boolean {
  const words = text.toLowerCase().match(/[a-z]+/g) ?? [];
  if (!words.length) return false;
  const letters = words.join("");
  if (/(.)\1{4,}/.test(letters)) return true; // "yyyyy"
  const vowels = (letters.match(/[aeiouy]/g) ?? []).length;
  if (letters.length >= 12 && vowels / letters.length < 0.2) return true;
  // Most real words are short; mashing produces long words with no vowels in a long stretch.
  const bad = words.filter((w) => w.length >= 6 && (/[^aeiouy]{5,}/.test(w) || w.length > 18));
  return bad.length / words.length > 0.3;
}

/** Problem with a bio, or null if it's fine. English; the form shows the same text. */
export function bioProblem(bio: string): string | null {
  const text = bio.trim();
  const words = text.split(/\s+/).filter(Boolean);
  if (text.length < BIO_MIN_CHARS || words.length < BIO_MIN_WORDS) {
    return `Write a few real sentences about yourself (at least ${BIO_MIN_WORDS} words): what you enjoy and what people like doing with you.`;
  }
  if (!ETHIOPIC.test(text) && LATIN.test(text) && looksLikeGibberish(text)) {
    return "Your 'about you' text doesn't read as real words. Customers read it before they book, so tell them about yourself.";
  }
  return null;
}

/** Names: letters (any script), spaces, hyphens, apostrophes and dots. 2 to 40 characters. */
export function nameProblem(name: string): string | null {
  const n = name.trim();
  if (n.length < 2 || n.length > 40) return "Enter your first name.";
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(n)) return "Use only letters in your name.";
  return null;
}

/**
 * Latest birth year we accept. With only a year we can't tell if someone born in (this year - 18)
 * has had their birthday yet, so we ask for one more year. People who turned 18 this year are
 * confirmed by the safety team from the date of birth on their ID.
 */
export function latestBirthYear(now = new Date()): number {
  return now.getFullYear() - MIN_AGE - 1;
}

export function birthYearProblem(value: string, now = new Date()): string | null {
  if (!value) return null;
  const year = Number(value);
  if (!Number.isInteger(year) || year > latestBirthYear(now) || year < now.getFullYear() - 90) {
    return `Enter the year you were born. You must be over ${MIN_AGE}; if you turned ${MIN_AGE} this year, leave it empty and we confirm it from your ID.`;
  }
  return null;
}
