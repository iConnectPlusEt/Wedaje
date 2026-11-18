// Location helpers for user-added meeting places. Pure functions, unit tested.

export type LatLng = { lat: number; lng: number };

/** Addis Ababa city centre (Meskel Square), used to centre maps. */
export const ADDIS: LatLng = { lat: 9.0108, lng: 38.7613 };

/** Rough box around greater Addis Ababa. Places must be inside it during the pilot. */
const ADDIS_BOX = { minLat: 8.80, maxLat: 9.15, minLng: 38.60, maxLng: 38.95 };

/** How close (metres) a phone's location must be to the place to check in there. GPS in Addis is often off by 100 m+. */
export const CHECKIN_RADIUS_M = 300;

export function inAddis(p: LatLng): boolean {
  return p.lat >= ADDIS_BOX.minLat && p.lat <= ADDIS_BOX.maxLat && p.lng >= ADDIS_BOX.minLng && p.lng <= ADDIS_BOX.maxLng;
}

export function validLatLng(lat: unknown, lng: unknown): LatLng | null {
  const a = typeof lat === "string" ? Number(lat) : lat;
  const b = typeof lng === "string" ? Number(lng) : lng;
  if (typeof a !== "number" || typeof b !== "number" || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (a < -90 || a > 90 || b < -180 || b > 180) return null;
  return { lat: a, lng: b };
}

/** Great-circle distance in metres. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Reads coordinates from a full Google Maps link, for example
 *   https://www.google.com/maps/place/Tomoca/@9.0301,38.7520,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d9.0300!4d38.7525
 *   https://maps.google.com/?q=9.03,38.75     https://www.google.com/maps/search/?api=1&query=9.03,38.75
 * The exact pin (!3d…!4d…) wins over the map centre (@…). Short links (maps.app.goo.gl) must be expanded first.
 */
export function parseGoogleMapsUrl(raw: string): (LatLng & { name?: string }) | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (!isGoogleMapsHost(url.hostname)) return null;
  const text = decodeURIComponent(url.href);
  const pick = (m: RegExpMatchArray | null) => (m ? validLatLng(m[1], m[2]) : null);
  const pin = pick(text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/));
  const query = url.searchParams.get("q") ?? url.searchParams.get("query") ?? url.searchParams.get("ll") ?? "";
  const fromQuery = pick(query.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/));
  const centre = pick(text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/));
  const point = pin ?? fromQuery ?? centre;
  if (!point) return null;
  const nameMatch = url.pathname.match(/\/maps\/place\/([^/@]+)/);
  const name = nameMatch ? decodeURIComponent(nameMatch[1].replace(/\+/g, " ")).trim() : undefined;
  return { ...point, ...(name ? { name } : {}) };
}

export function isGoogleMapsHost(host: string): boolean {
  return /^(www\.)?google\.[a-z.]+$/.test(host) || /^maps\.google\.[a-z.]+$/.test(host) || host === "maps.app.goo.gl" || host === "goo.gl";
}

export function isShortMapsLink(raw: string): boolean {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" && (u.hostname === "maps.app.goo.gl" || (u.hostname === "goo.gl" && u.pathname.startsWith("/maps")));
  } catch {
    return false;
  }
}

/** A link that opens the place in Google Maps (app or website). No API key needed. */
export function googleMapsLink(p: LatLng): string {
  return `https://www.google.com/maps/search/?api=1&query=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
}

/**
 * Proof that someone is at the meeting place. Partner venues: the code at the counter (or location, if the venue is
 * on the map). Public places: the phone's location must be within CHECKIN_RADIUS_M. Returns an error message or null.
 */
export function checkinProblem(
  venue: { partner: boolean; checkinCode: string; lat: number | null; lng: number | null },
  proof: { code?: string; lat?: number; lng?: number },
): string | null {
  const code = proof.code?.trim().toUpperCase();
  if (code) return venue.partner && code === venue.checkinCode ? null : "That venue code doesn't match this booking's venue.";
  const here = validLatLng(proof.lat, proof.lng);
  if (!here) return venue.partner ? "Enter the venue code from the counter." : "Allow location access on your phone to check in here.";
  if (venue.lat == null || venue.lng == null) return "Enter the venue code from the counter.";
  const d = distanceMeters(here, { lat: venue.lat, lng: venue.lng });
  if (d > CHECKIN_RADIUS_M) return `You seem to be about ${Math.round(d / 10) * 10} m away. Check in when you arrive at the place.`;
  return null;
}
