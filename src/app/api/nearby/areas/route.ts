import { NextResponse } from "next/server";
import { AREAS } from "@/lib/constants";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Public neighborhood centers used when an area has no geocoded venues yet.
// These are broad discovery anchors, not user or venue coordinates.
const AREA_CENTERS: Record<(typeof AREAS)[number], { lat: number; lng: number }> = {
  Bole: { lat: 8.995, lng: 38.789 },
  Kazanchis: { lat: 9.0143, lng: 38.7669 },
  Piassa: { lat: 9.0337, lng: 38.7548 },
  Sarbet: { lat: 8.997, lng: 38.759 },
  CMC: { lat: 9.016, lng: 38.812 },
  Megenagna: { lat: 9.0199, lng: 38.801 },
  "Arat Kilo": { lat: 9.0329, lng: 38.7634 },
  "Old Airport": { lat: 9.0036, lng: 38.7261 },
};

/** Returns rough centers of areas with checked public meeting places. No visitor location is sent here. */
export async function GET() {
  const places = await db.venue.findMany({
    where: { checked: true, lat: { not: null }, lng: { not: null } },
    select: { area: true, lat: true, lng: true },
  });
  const centers = new Map<string, { lat: number; lng: number; count: number }>();
  for (const place of places) {
    if (place.lat == null || place.lng == null) continue;
    const area = AREAS.find((name) => name.toLowerCase() === place.area.trim().toLowerCase());
    if (!area) continue;
    const row = centers.get(area) ?? { lat: 0, lng: 0, count: 0 };
    row.lat += place.lat;
    row.lng += place.lng;
    row.count += 1;
    centers.set(area, row);
  }
  // Keep every supported area available even when production has no checked
  // venues with coordinates yet. Where there are verified venues, use their
  // average as a more useful center.
  const areas = AREAS.map((name) => {
    const row = centers.get(name);
    return row
      ? { name, lat: row.lat / row.count, lng: row.lng / row.count }
      : { name, ...AREA_CENTERS[name] };
  });
  return NextResponse.json(areas, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } });
}
