import { NextResponse } from "next/server";
import { AREAS } from "@/lib/constants";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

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
  const areas = [...centers].map(([name, row]) => ({ name, lat: row.lat / row.count, lng: row.lng / row.count }));
  return NextResponse.json(areas, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } });
}
