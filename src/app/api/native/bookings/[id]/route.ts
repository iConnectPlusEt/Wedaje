import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { BookingError, cancelBooking, checkIn, endMeeting, loadBookingFor, raiseAlert, reportBooking, reportNotHappened, requestPayout, respondToBooking, reviewBooking, submitCbeTransfer } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to manage this booking." }, { status: 401 });
  const { id } = await params;
  const body = await request.json().catch(() => ({})) as { action?: string; accepted?: boolean; reference?: string; reason?: string; code?: string; lat?: number; lng?: number; stars?: number; comment?: string; category?: string; accountName?: string; accountNumber?: string };
  try {
    switch (body.action) {
      case "accept": case "decline": await respondToBooking(user, id, body.action === "accept"); break;
      case "cancel": await cancelBooking(user, id, new Date(), body.reason); break;
      case "checkin": await checkIn(user, id, { code: body.code, lat: body.lat, lng: body.lng }); break;
      case "end": await endMeeting(user, id); break;
      case "report-no-show": await reportNotHappened(user, id, body.reason ?? "Meeting didn't happen"); break;
      case "cbe-reference": await submitCbeTransfer(user, id, body.reference ?? ""); break;
      case "withdraw": await requestPayout(user, id, body.accountName, body.accountNumber); break;
      case "sos": await raiseAlert(user, id, "SOS", Number.isFinite(body.lat) ? body.lat : undefined, Number.isFinite(body.lng) ? body.lng : undefined); break;
      case "leave": await raiseAlert(user, id, "LEAVE", Number.isFinite(body.lat) ? body.lat : undefined, Number.isFinite(body.lng) ? body.lng : undefined); break;
      case "review": await reviewBooking(user, id, Number(body.stars), body.comment); break;
      case "report": await reportBooking(user, id, body.category ?? "OTHER", body.reason ?? ""); break;
      default: return NextResponse.json({ error: "Unknown booking action." }, { status: 400 });
    }
    const booking = await loadBookingFor(user, id);
    return NextResponse.json({ ok: true, status: booking.status, paymentStatus: booking.payment?.status ?? null });
  } catch (error) {
    if (error instanceof BookingError) return NextResponse.json({ error: error.message }, { status: 400 });
    throw error;
  }
}
