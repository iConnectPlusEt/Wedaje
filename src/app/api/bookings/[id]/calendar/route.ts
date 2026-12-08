import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { BookingError, loadBookingFor } from "@/lib/bookings";
import { bookingEvent, buildIcs } from "@/lib/calendar";
import { CATEGORIES, isCategory } from "@/lib/constants";

// The meeting as an .ics file, for the two people in it.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const b = await loadBookingFor(user, id);
    const isCustomer = b.customerId === user.id;
    if (!isCustomer && b.companionId !== user.id) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const other = isCustomer ? b.companion.name : (b.guestName ?? b.customer.name);
    const activity = isCategory(b.category) ? CATEGORIES[b.category].label : b.category;
    const ics = buildIcs(bookingEvent(b, other, activity, new URL(req.url).origin));
    return new NextResponse(ics, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="wedaj-meeting.ics"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: "Not found" }, { status: 404 });
    throw e;
  }
}
