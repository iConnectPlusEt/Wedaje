import { notFound } from "next/navigation";
import { googleMapsLink } from "@/lib/geo";
import { db } from "@/lib/db";
import { bookingEnd } from "@/lib/bookings";
import { formatAddis } from "@/lib/time";
import { addHours } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = { title: "Shared meeting | Wedaj", robots: { index: false, follow: false } };

const STATUS: Record<string, string> = {
  REQUESTED: "Requested, not confirmed yet",
  ACCEPTED: "Accepted",
  PAID: "Confirmed",
  IN_PROGRESS: "Meeting now (both checked in at the place)",
  COMPLETED: "Finished",
  ENDED_EARLY: "Ended early",
  CANCELLED: "Cancelled",
  DECLINED: "Declined",
};

// A read-only page for a trusted person (family member, friend). No login. It shows only first names, the place and
// the timing, never phone numbers or ID details, and it stops working 12 hours after the meeting ends.
export default async function SharedMeetingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) notFound();
  const b = await db.booking.findUnique({
    where: { shareToken: token },
    include: { customer: { select: { name: true } }, companion: { select: { name: true } }, venue: true, alerts: { where: { status: "OPEN" } } },
  });
  if (!b || new Date() > addHours(bookingEnd(b), 12)) notFound();
  const halfwayOk = b.safetyCheckinAt ? formatAddis(b.safetyCheckinAt) : null;
  return (
    <div className="mx-auto max-w-md space-y-4" data-testid="shared-meeting">
      <h1 className="text-2xl font-bold">Shared meeting</h1>
      <p className="muted">Someone you know shared this Wedaj meeting with you so you know where they are. Wedaj meetings are platonic and happen only in public places.</p>
      <div className="card space-y-1">
        <p><strong>Who:</strong> {b.customer.name} and {b.companion.name} (both ID and selfie checked by Wedaj)</p>
        <p><strong>When:</strong> {formatAddis(b.startAt)} to {formatAddis(bookingEnd(b))}</p>
        <p><strong>Where:</strong> {b.venue.name}, {b.venue.address}</p>
        {b.venue.lat != null && b.venue.lng != null && (
          <p><a className="underline" href={googleMapsLink({ lat: b.venue.lat, lng: b.venue.lng })} target="_blank" rel="noreferrer">🗺️ Open in Google Maps</a></p>
        )}
        <p><strong>Status:</strong> <span data-testid="shared-status">{STATUS[b.status] ?? b.status}</span></p>
        <p><strong>Checked in at the place:</strong> {b.customerCheckinAt || b.companionCheckinAt ? [b.customerCheckinAt && `${b.customer.name} ${formatAddis(b.customerCheckinAt)}`, b.companionCheckinAt && `${b.companion.name} ${formatAddis(b.companionCheckinAt)}`].filter(Boolean).join(", ") : "not yet"}</p>
        {halfwayOk && <p><strong>Halfway &quot;I&apos;m OK&quot;:</strong> {halfwayOk}</p>}
        {b.alerts.length > 0 && <p className="font-bold text-danger">A safety alert is open. The Wedaj safety team has been notified.</p>}
      </div>
      <p className="text-sm">If you are worried and can&apos;t reach them, call the police on <a className="font-bold underline" href="tel:991">991</a>.</p>
    </div>
  );
}
