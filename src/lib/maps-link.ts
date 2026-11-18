// Server-only: turn a pasted Google Maps link into coordinates. Short links (maps.app.goo.gl) are followed,
// but only through Google hosts, so this cannot be used to make the server call arbitrary addresses.
import { isGoogleMapsHost, isShortMapsLink, parseGoogleMapsUrl, type LatLng } from "./geo";

export async function coordinatesFromMapsLink(raw: string): Promise<(LatLng & { name?: string }) | null> {
  const direct = parseGoogleMapsUrl(raw);
  if (direct) return direct;
  if (!isShortMapsLink(raw)) return null;
  let url = raw.trim();
  for (let hop = 0; hop < 5; hop++) {
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(5000) }).catch(() => null);
    const next = res?.headers.get("location");
    if (!next) return null;
    const target = new URL(next, url);
    if (target.protocol !== "https:" || !isGoogleMapsHost(target.hostname)) return null;
    const parsed = parseGoogleMapsUrl(target.href);
    if (parsed) return parsed;
    url = target.href;
  }
  return null;
}
