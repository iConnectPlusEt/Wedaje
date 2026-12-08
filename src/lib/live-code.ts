// The "live selfie" code: 4 digits a person writes on paper and holds next to their face in their ID-check selfie.
// An old or stolen photo cannot show today's code. The code comes from a secret, the person and the Addis day,
// so it stays the same if they reload the page, changes every day, and cannot be guessed for someone else.
import { createHmac } from "node:crypto";
import { derivedSecret } from "./secret-box";

const DAY = 86_400_000;
const ADDIS = 3 * 3_600_000;
const addisDay = (d: Date) => new Date(d.getTime() + ADDIS).toISOString().slice(0, 10);

export function liveCodeFor(userId: string, day: string): string {
  const h = createHmac("sha256", derivedSecret("live-selfie")).update(`${userId}:${day}`).digest();
  return String(1000 + (h.readUInt32BE(0) % 9000)); // 1000–9999: never starts with 0, so it is never misread
}

/** The code to show now. */
export function currentLiveCode(userId: string, now = new Date()): string {
  return liveCodeFor(userId, addisDay(now));
}

/**
 * The code to save with an ID check. The person was shown today's code, or yesterday's if they opened the page just
 * before midnight; anything else sent by the browser is ignored and today's code is saved.
 */
export function liveCodeToSave(userId: string, shown: string, now = new Date()): string {
  const today = currentLiveCode(userId, now);
  const yesterday = liveCodeFor(userId, addisDay(new Date(now.getTime() - DAY)));
  return shown === yesterday ? yesterday : today;
}
