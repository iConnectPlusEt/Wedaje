import { NextResponse } from "next/server";
import { BookingError } from "@/lib/bookings";
import { guestAlert } from "@/lib/guests";

// SOS from a guest's link (someone booked for them; they have no account). Same alert as a member's SOS.
export async function POST(req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { lat?: number; lng?: number };
  try {
    await guestAlert(token, "SOS", body.lat, body.lng);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 404 });
    throw e;
  }
}
