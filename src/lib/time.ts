// Addis Ababa is UTC+3 all year (no daylight saving), so conversions are simple.
export const ADDIS_OFFSET_HOURS = 3;

/** Hour and minute of a moment as a clock in Addis Ababa reads it. */
export function addisClock(d: Date): { hour: number; minute: number; dateKey: string } {
  const shifted = new Date(d.getTime() + ADDIS_OFFSET_HOURS * 3600_000);
  return {
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    dateKey: shifted.toISOString().slice(0, 10),
  };
}

/** Parses a "YYYY-MM-DDTHH:mm" value typed in Addis local time. */
export function parseAddisLocal(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const [, y, mo, da, h, mi] = m.map(Number);
  return new Date(Date.UTC(y, mo - 1, da, h - ADDIS_OFFSET_HOURS, mi));
}

export function formatAddis(d: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Addis_Ababa",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function addHours(d: Date, h: number): Date {
  return new Date(d.getTime() + h * 3600_000);
}
