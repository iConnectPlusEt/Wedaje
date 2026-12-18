import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const venues = await db.venue.findMany({ where: { safeVenue: true, checked: true }, orderBy: [{ partner: "desc" }, { name: "asc" }], select: { id: true, name: true, area: true, address: true, kind: true, partner: true, lat: true, lng: true } });
  return NextResponse.json({ venues }, { headers: { "Cache-Control": "public, max-age=300" } });
}
