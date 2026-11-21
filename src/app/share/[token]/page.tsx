import { notFound } from "next/navigation";
import { googleMapsLink } from "@/lib/geo";
import { contactPhone, telLink } from "@/lib/contact-info";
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
  const b = await db.booking.findFirst({
    where: { OR: [{ shareToken: token }, { companionShareToken: token }] },
    include: { customer: { select: { name: true } }, companion: { select: { name: true } }, venue: true, alerts: { where: { status: "OPEN" }, orderBy: { createdAt: "desc" } } },
  });
  if (!b || new Date() > addHours(bookingEnd(b), 12)) notFound();
  // Each person has their own link, so it only ever shows the location of the person who shared it.
  const ownerId = b.shareToken === token ? b.customerId : b.companionId;
  const ownerName = b.shareToken === token ? b.customer.name : b.companion.name;
  const point = await db.meetingLocation.findUnique({ where: { bookingId_userId: { bookingId: b.id, userId: ownerId } } });
  const sos = b.alerts.find((a) => a.type === "SOS" && a.userId === ownerId);
  const halfwayOk = b.safetyCheckinAt ? formatAddis(b.safetyCheckinAt) : null;
  const minsAgo = point ? Math.max(0, Math.round((Date.now() - point.at.getTime()) / 60000)) : null;
  return (
    <div className="mx-auto max-w-md space-y-4" data-testid="shared-meeting">
      <meta httpEquiv="refresh" content="60" />
      {sos && (
        <div className="space-y-2 rounded-2xl bg-danger p-4 text-white" role="alert" data-testid="shared-sos">
          <p className="text-lg font-extrabold">🆘 {ownerName} pressed SOS at {formatAddis(sos.createdAt)}</p>
          <p>The Wedaj safety team has been alerted. Call {ownerName} now. If you can&apos;t reach them, call the police.</p>
          <a href="tel:991" className="btn w-full bg-white font-bold text-danger">📞 Call police 991</a>
          <a href={telLink(contactPhone())} className="btn w-full border border-white text-white">📞 Call Wedaj {contactPhone()}</a>
        </div>
      )}
      <h1 className="text-2xl font-bold">Shared meeting</h1>
      <section className="card space-y-1" data-testid="shared-live">
        <h2 className="font-bold">📡 {ownerName}&apos;s live location</h2>
        {point ? (
          <>
            <p>Updated {minsAgo === 0 ? "just now" : `${minsAgo} min ago`} ({formatAddis(point.at)}){point.accuracy ? `, within about ${point.accuracy} m` : ""}.</p>
            <p><a className="font-semibold underline" href={googleMapsLink({ lat: point.lat, lng: point.lng })} target="_blank" rel="noreferrer" data-testid="shared-live-map">🗺️ See where {ownerName} is now</a></p>
          </>
        ) : (
          <p className="muted">{ownerName} hasn&apos;t turned on live location. You can still see the place and check-ins below.</p>
        )}
        <p className="text-xs muted">This page refreshes every minute. Live location works only while {ownerName} has Wedaj open, and is deleted 12 hours after the meeting.</p>
      </section>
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
