import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { BookingError, bookingEnd, loadBookingFor } from "@/lib/bookings";
import { db } from "@/lib/db";
import { saveLocation, stopSharing } from "@/lib/live-location";

// Return a point only when its owner opted in and only to the other booking party.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const booking = await loadBookingFor(user, id);
    const isCustomer = booking.customerId === user.id;
    const isCompanion = booking.companionId === user.id;
    if (!isCustomer && !isCompanion) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const now = new Date();
    const open = ["PAID", "IN_PROGRESS"].includes(booking.status) &&
      now.getTime() >= booking.startAt.getTime() - 30 * 60_000 &&
      now.getTime() <= bookingEnd(booking).getTime() + 15 * 60_000;
    if (!open) return NextResponse.json({ point: null }, { headers: { "Cache-Control": "private, no-store" } });
    const otherUserId = isCustomer ? booking.companionId : booking.customerId;
    const point = await db.meetingLocation.findFirst({
      where: { bookingId: booking.id, userId: otherUserId, sharingWithParticipant: true },
      select: { lat: true, lng: true, accuracy: true, at: true },
    });
    return NextResponse.json({ point }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof BookingError) return NextResponse.json({ error: "Not found" }, { status: 404 });
    throw error;
  }
}

// The phone sends its location here about once a minute while the person has live sharing on.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { lat?: unknown; lng?: unknown; accuracy?: unknown; shareWithParticipant?: unknown };
  try {
    const p = await saveLocation(user, id, body);
    return NextResponse.json({ ok: true, at: p.at });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  await stopSharing(user, id);
  return NextResponse.json({ ok: true });
}
