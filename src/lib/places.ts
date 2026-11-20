// Places people agree on themselves (no admin check). Public places only: anything that sounds private is refused,
// and the same place typed twice is reused instead of duplicated.
import { db } from "./db";
import { AREAS } from "./constants";
import { checkMessage } from "./contact-filter";
import { makeVenueCode } from "./admin-setup";
import { coordinatesFromMapsLink } from "./maps-link";

export class PlaceError extends Error {}

const PRIVATE = /\b(home|house|apartment|apartama|condo(minium)?|flat|bed ?room|hotel room|my room|your room|my place|your place|guest ?house|airbnb|office|lodge room)\b/i;

/** Pure check, unit tested: is this place name acceptable for a meeting? Returns an error message or null. */
export function placeProblem(name: string, area: string): string | null {
  const n = name.trim();
  if (n.length < 3) return "Write the name of the place (at least 3 letters).";
  if (n.length > 80) return "Keep the place name short.";
  if (!(AREAS as readonly string[]).includes(area)) return "Pick the area.";
  if (PRIVATE.test(n)) return "Meetings are in public places only, never homes, offices or hotel rooms. Pick a café, restaurant, park, mall or museum.";
  if (checkMessage(n).blocked) return "Write only the place name, without phone numbers or links.";
  return null;
}

export async function agreedPlace(userId: string, name: string, area: string, mapsLink: string) {
  const problem = placeProblem(name, area);
  if (problem) throw new PlaceError(problem);
  const clean = name.trim().replace(/\s+/g, " ");
  const existing = await db.venue.findFirst({ where: { area, safeVenue: true, name: { equals: clean } } });
  if (existing) return existing;
  const coords = mapsLink.trim() ? await coordinatesFromMapsLink(mapsLink.trim()).catch(() => null) : null;
  return db.venue.create({
    data: {
      name: clean, area, address: area, kind: "CAFE", checkinCode: makeVenueCode(),
      safeVenue: true, staffBriefed: false, partner: false, checked: true, createdById: userId,
      lat: coords?.lat ?? null, lng: coords?.lng ?? null,
    },
  });
}
