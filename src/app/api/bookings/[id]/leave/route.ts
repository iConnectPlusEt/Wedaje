import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { BookingError, raiseAlert } from "@/lib/bookings";

// "I need to leave": a quiet alert. The safety team calls with a reason to go; the other person sees nothing.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { lat?: number; lng?: number };
  try {
    await raiseAlert(user, id, "LEAVE", body.lat, body.lng);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 404 });
    throw e;
  }
}
