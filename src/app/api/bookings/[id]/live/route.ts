import { NextResponse } from "next/server";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { BookingError, loadBookingFor } from "@/lib/bookings";
import { bookingMessagesQuery, getRealtime, realtimeEnabled } from "@/lib/realtime";

export const dynamic = "force-dynamic";

// Returns a sealed live query for this booking's chat, only to the two people in the booking and to admins.
// Sealed queries expire, so the browser calls this again to renew.
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  // Not an error: without Neon Realtime the chat simply refreshes every few seconds instead.
  if (!realtimeEnabled()) return NextResponse.json({ enabled: false });
  const { id } = await ctx.params;
  try {
    const booking = await loadBookingFor(user, id);
    const sealed = await getRealtime().seal({ query: bookingMessagesQuery(booking.id, user.id, isAdmin(user)) });
    return NextResponse.json({ sealed, url: process.env.NEON_REALTIME_URL });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 404 });
    throw e;
  }
}
