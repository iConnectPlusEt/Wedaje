// The signed-in person's unread conversations, for the live badge and the "new message" pop-up.
// Only names and times: never message text (the pop-up can be seen over someone's shoulder).
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listConversations } from "@/lib/messages";
import { bookingActionCount, latestBookingAction } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ count: 0, bookingCount: 0, latest: null }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const [conversations, bookingCount, latestBooking] = await Promise.all([
    listConversations(user.id), bookingActionCount(user.id), latestBookingAction(user.id),
  ]);
  const unread = conversations.filter((c) => c.unread);
  const top = unread[0];
  return NextResponse.json(
    { count: unread.length, bookingCount, latestBooking, latest: top?.last ? { id: top.id, from: top.other.name, at: top.last.createdAt.toISOString() } : null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
