// Companions' weekly open times and the Ethiopian clock. Pure functions, unit tested.
import { ADDIS_OFFSET_HOURS, addHours } from "./time";

export type Slot = { weekday: number; startMin: number; endMin: number }; // Addis local; weekday 0 = Sunday
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export const WEEKDAYS_AM = ["እሑድ", "ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ"] as const;
/** Companions must confirm their open times this often, or they stop appearing in search. */
export const AVAILABILITY_FRESH_DAYS = 14;

function addisParts(d: Date) {
  const s = new Date(d.getTime() + ADDIS_OFFSET_HOURS * 3600_000);
  return { weekday: s.getUTCDay(), minutes: s.getUTCHours() * 60 + s.getUTCMinutes(), dateKey: s.toISOString().slice(0, 10) };
}

/** True when the whole meeting (start to end) falls inside one open slot on that weekday. */
export function fitsAvailability(slots: Slot[], startAt: Date, hours: number): boolean {
  const a = addisParts(startAt);
  const end = a.minutes + hours * 60;
  return slots.some((s) => s.weekday === a.weekday && s.startMin <= a.minutes && end <= s.endMin);
}

export function isAvailabilityFresh(confirmedAt: Date | null | undefined, now = new Date()): boolean {
  return !!confirmedAt && now.getTime() - confirmedAt.getTime() <= AVAILABILITY_FRESH_DAYS * 86400_000;
}

/** Whole-hour start times in the next `days` days that leave room for at least `minHours`, at least 1 hour from now. */
export function openStarts(slots: Slot[], now = new Date(), days = 7, minHours = 1): { value: string; startAt: Date }[] {
  const out: { value: string; startAt: Date }[] = [];
  const earliest = now.getTime() + 3600_000;
  const today = addisParts(now);
  const midnightUtc = Date.parse(today.dateKey + "T00:00:00Z") - ADDIS_OFFSET_HOURS * 3600_000; // Addis midnight today
  for (let d = 0; d < days; d++) {
    const dayStart = midnightUtc + d * 86400_000;
    const weekday = (today.weekday + d) % 7;
    for (const s of slots.filter((x) => x.weekday === weekday).sort((x, y) => x.startMin - y.startMin)) {
      for (let m = Math.ceil(s.startMin / 60) * 60; m + minHours * 60 <= s.endMin; m += 60) {
        const startAt = new Date(dayStart + m * 60_000);
        if (startAt.getTime() < earliest) continue;
        const local = new Date(startAt.getTime() + ADDIS_OFFSET_HOURS * 3600_000).toISOString().slice(0, 16);
        out.push({ value: local, startAt });
      }
    }
  }
  return out;
}

/** "Available today": has an open start later today. */
export function availableToday(slots: Slot[], now = new Date()): boolean {
  const today = addisParts(now).dateKey;
  return openStarts(slots, now, 1).some((o) => addisParts(o.startAt).dateKey === today);
}

/**
 * The Ethiopian clock counts hours from 6 am: 7 am international is 1 o'clock, 2 pm is 8 o'clock.
 * Returns e.g. "8 ሰዓት ከሰዓት" for 2 pm.
 */
export function ethiopianTime(d: Date): string {
  const { minutes } = addisParts(d);
  const h24 = Math.floor(minutes / 60);
  const min = minutes % 60;
  const eth = ((h24 - 6 + 24) % 12) || 12;
  const part = h24 >= 6 && h24 < 12 ? "ጠዋት" : h24 >= 12 && h24 < 18 ? "ከሰዓት" : h24 >= 18 ? "ማታ" : "ሌሊት";
  return `${eth}${min ? ":" + String(min).padStart(2, "0") : ""} ሰዓት ${part}`;
}

/** "Sat 2:00 pm" in Addis time. */
export function shortAddis(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Addis_Ababa", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(d);
}

export function endOf(startAt: Date, hours: number): Date {
  return addHours(startAt, hours);
}

/** How many whole hours fit from this start until its open slot ends (0 if it isn't inside one). */
export function hoursAvailableFrom(slots: Slot[], startAt: Date, cap = 8): number {
  const a = addisParts(startAt);
  const s = slots.find((x) => x.weekday === a.weekday && x.startMin <= a.minutes && a.minutes < x.endMin);
  return s ? Math.min(cap, Math.floor((s.endMin - a.minutes) / 60)) : 0;
}

/** Every new companion starts open every day 10 am – 8 pm; they can change it on their dashboard. */
export const DEFAULT_SLOTS: Slot[] = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMin: 10 * 60, endMin: 20 * 60 }));

/**
 * Groups the week (Monday first) into runs of days with the same times, so a profile shows
 * "Monday – Friday 8:00–21:00" instead of five identical rows. `times` is "" for a day with no open times.
 */
export function groupWeek(slots: { weekday: number; startMin: number; endMin: number }[]): { from: number; to: number; times: string }[] {
  const hhmm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  const order = [1, 2, 3, 4, 5, 6, 0];
  const out: { from: number; to: number; times: string }[] = [];
  for (const d of order) {
    const times = slots.filter((x) => x.weekday === d).sort((a, b) => a.startMin - b.startMin).map((x) => `${hhmm(x.startMin)}–${hhmm(x.endMin)}`).join(", ");
    const last = out[out.length - 1];
    if (last && last.times === times) last.to = d;
    else out.push({ from: d, to: d, times });
  }
  return out;
}
