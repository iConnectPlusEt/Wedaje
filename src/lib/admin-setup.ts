import { timingSafeEqual } from "node:crypto";

/** Constant-time check of the one-time admin setup code. An empty or missing expected code never matches. */
export function verifySetupCode(expected: string | undefined, given: string): boolean {
  if (!expected || expected.length < 12) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given.trim());
  return a.length === b.length && timingSafeEqual(a, b);
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

/** A 6-character venue check-in code without look-alike characters. */
export function makeVenueCode(random: (n: number) => number = (n) => Math.floor(Math.random() * n)): string {
  let out = "";
  for (let i = 0; i < 6; i++) out += ALPHABET[random(ALPHABET.length)];
  return out;
}
