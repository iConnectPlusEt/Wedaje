// Add-to-calendar and directions for a meeting. Pure functions, unit tested.
// The .ics file works with Apple Calendar, Outlook and Google Calendar (import); the Google link opens a prefilled event.

export type CalendarEvent = { uid: string; start: Date; end: Date; title: string; location: string; description: string; url: string };

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Escape text for an iCalendar value (RFC 5545 §3.3.11). */
export const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** Fold lines longer than 75 octets, as RFC 5545 asks. */
function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (Buffer.byteLength(cur + ch) > (out.length ? 74 : 75)) { out.push(cur); cur = ""; }
    cur += ch;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function buildIcs(e: CalendarEvent, now = new Date()): string {
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Wedaj//Meetings//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.uid}@wedaj`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(e.start)}`,
    `DTEND:${stamp(e.end)}`,
    `SUMMARY:${icsText(e.title)}`,
    `LOCATION:${icsText(e.location)}`,
    `DESCRIPTION:${icsText(e.description)}`,
    `URL:${e.url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Reminder", "TRIGGER:-PT1H", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function googleCalendarLink(e: CalendarEvent): string {
  const q = new URLSearchParams({
    action: "TEMPLATE", text: e.title, dates: `${stamp(e.start)}/${stamp(e.end)}`,
    details: `${e.description}\n${e.url}`, location: e.location, ctz: "Africa/Addis_Ababa",
  });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** Google Maps directions to a place, from wherever the phone is. */
export function directionsLink(p: { lat: number; lng: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
}

/** A booking as a calendar event. The location is the public place; no phone numbers go into a calendar. */
export function bookingEvent(
  b: { id: string; startAt: Date; hours: number; category: string; venue: { name: string; address: string } },
  otherName: string, activity: string, base: string,
): CalendarEvent {
  return {
    uid: b.id,
    start: b.startAt,
    end: new Date(b.startAt.getTime() + b.hours * 3_600_000),
    title: `${activity} with ${otherName} (Wedaj)`,
    location: `${b.venue.name}, ${b.venue.address}`,
    description: "Your Wedaj meeting. Check in on the app when you arrive; the SOS button is on the meeting page.",
    url: `${base.replace(/\/$/, "")}/bookings/${b.id}`,
  };
}
