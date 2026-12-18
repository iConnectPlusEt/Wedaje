import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { requestBooking, BookingError } from "@/lib/bookings";
import { photoUrl } from "@/lib/photos";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to view bookings." }, { status: 401 });
  const rows = await db.booking.findMany({
    where: { OR: [{ customerId: user.id }, { companionId: user.id }] }, orderBy: { startAt: "desc" }, take: 100,
    include: { customer: { select: { id: true, name: true, role: true, gender: true, photo: true, verificationStatus: true, banned: true, likes: true, interests: true, prefLanguages: true } }, companion: { select: { id: true, name: true } }, venue: { select: { name: true, area: true, address: true, lat: true, lng: true } }, payment: true, reviews: { where: { authorId: user.id }, select: { id: true } } },
  });
  return NextResponse.json({ bookings: rows.map((b) => ({ id: b.id, status: b.status, startAt: b.startAt, hours: b.hours, category: b.category, total: b.total, companionFee: b.companionFee, customer: { name: b.customer.name, gender: b.customer.gender, photoUrl: user.role === "COMPANION" ? photoUrl(user, b.customer, true) : null, interests: b.customer.interests.split(",").filter(Boolean), languages: b.customer.prefLanguages.split(",").filter(Boolean) }, companion: b.companion, venue: b.venue, customerCheckinAt: b.customerCheckinAt, companionCheckinAt: b.companionCheckinAt, endedAt: b.endedAt, paymentStatus: b.payment?.status ?? null, hasReviewed: b.reviews.length > 0 })) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to request a booking." }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { companionId?: string; venueId?: string; category?: string; startAt?: string; hours?: number; note?: string };
  const startAt = body.startAt ? new Date(body.startAt) : new Date(NaN);
  if (!body.companionId || !body.venueId || !body.category || !Number.isFinite(startAt.getTime()) || !Number.isInteger(body.hours)) return NextResponse.json({ error: "Choose a companion, activity, place, time and duration." }, { status: 400 });
  try {
    const booking = await requestBooking(user, { companionId: body.companionId, venueId: body.venueId, category: body.category, startAt, hours: body.hours!, note: body.note });
    return NextResponse.json({ bookingId: booking.id }, { status: 201 });
  } catch (error) {
    if (error instanceof BookingError) return NextResponse.json({ error: error.message }, { status: 400 });
    throw error;
  }
}
