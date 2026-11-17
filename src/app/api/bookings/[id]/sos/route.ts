import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { BookingError, raiseSos } from "@/lib/bookings";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { lat?: number; lng?: number };
  try {
    await raiseSos(user, id, body.lat, body.lng);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 404 });
    throw e;
  }
}
