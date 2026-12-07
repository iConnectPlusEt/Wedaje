import { NextResponse } from "next/server";
import { BookingError } from "@/lib/bookings";
import { guestAlert } from "@/lib/guests";

// "I need to leave" from a guest's link: a quiet alert; the local friend sees nothing.
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { lat?: number; lng?: number };
  try {
    await guestAlert(token, "LEAVE", body.lat, body.lng);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 404 });
    throw e;
  }
}
