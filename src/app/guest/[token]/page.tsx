import { notFound } from "next/navigation";
import { guestCheckInAction } from "@/app/actions/booking";
import { Avatar } from "@/components/Avatar";
import { LocationCheckin } from "@/components/LocationCheckin";
import { SosButton } from "@/components/SosButton";
import { Verified } from "@/components/Verified";
import { getT } from "@/i18n";
import { bookingEnd } from "@/lib/bookings";
import { directionsLink } from "@/lib/calendar";
import { CATEGORIES, isCategory } from "@/lib/constants";
import { contactPhone, telLink } from "@/lib/contact-info";
import { googleMapsLink } from "@/lib/geo";
import { guestBooking } from "@/lib/guests";
import { formatAddis } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your Wedaj meeting", robots: { index: false, follow: false } };

const STATUS: Record<string, string> = {
  REQUESTED: "Waiting for the local friend to say yes",
  ACCEPTED: "Accepted",
  PAID: "Confirmed",
  IN_PROGRESS: "Meeting now",
  COMPLETED: "Finished",
  ENDED_EARLY: "Ended early",
  CANCELLED: "Cancelled",
  DECLINED: "The local friend couldn't make it",
  EXPIRED: "Not answered in time",
};

// The guest's page: someone (often family abroad) booked a local friend for them. No account needed: this link is
// their key. It shows the meeting, and lets them check in, press SOS or quietly ask to leave.
export default async function GuestPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const b = await guestBooking(token);
  if (!b) notFound();
  const { t } = await getT();
  const now = new Date();
  const live = b.status === "PAID" || b.status === "IN_PROGRESS";
  const checkinOpen = live && now.getTime() >= b.startAt.getTime() - 30 * 60_000 && now <= bookingEnd(b);
  const friend = b.companion.name.split(" ")[0];
  const activity = isCategory(b.category) ? CATEGORIES[b.category].label : b.category;
  const hasPhoto = !!b.companion.photo && !["CANCELLED", "DECLINED", "EXPIRED"].includes(b.status);

  return (
    <div className="mx-auto max-w-md space-y-4" data-testid="guest-page">
      <h1 className="text-2xl font-bold">{t("guest.hi").replace("{name}", b.guestName!)}</h1>
      <p className="muted">{t("guest.intro").replace("{payer}", b.customer.name.split(" ")[0])}</p>

      <section className="card flex items-center gap-4" data-testid="guest-friend">
        <Avatar name={b.companion.name} hue={b.companion.profile?.avatarHue ?? 200} size={72} src={hasPhoto ? `/api/guest/${token}/photo` : null} />
        <div>
          <p className="text-lg font-bold">{friend}</p>
          <Verified label={t("guest.idChecked")} className="text-sm" />
        </div>
      </section>

      <section className="card space-y-1" data-testid="guest-summary">
        <p><strong>{activity}</strong></p>
        <p><strong>When:</strong> {formatAddis(b.startAt)} to {formatAddis(bookingEnd(b))}</p>
        <p><strong>Where:</strong> {b.venue.name}, {b.venue.address}</p>
        {b.venue.lat != null && b.venue.lng != null && (
          <p className="flex flex-wrap gap-x-3">
            <a className="underline" href={googleMapsLink({ lat: b.venue.lat, lng: b.venue.lng })} target="_blank" rel="noreferrer">🗺️ {t("booking.openInMaps")}</a>
            <a className="underline" href={directionsLink({ lat: b.venue.lat, lng: b.venue.lng })} target="_blank" rel="noreferrer" data-testid="guest-directions">{t("cal.directions")}</a>
          </p>
        )}
        <p><strong>Status:</strong> <span data-testid="guest-status">{STATUS[b.status] ?? b.status}</span></p>
      </section>

      <section className="card space-y-2 text-sm" data-testid="guest-rules">
        <h2 className="text-base font-bold">{t("guest.rulesTitle")}</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t("guest.rule1")}</li>
          <li>{t("guest.rule2")}</li>
          <li>{t("guest.rule3")}</li>
        </ul>
      </section>

      {checkinOpen && (
        <section className="card space-y-3" data-testid="guest-checkin">
          <h2 className="text-lg font-bold">{t("booking.checkin")}</h2>
          {b.customerCheckinAt ? (
            <p className="font-bold text-brand" data-testid="guest-checked-in">✓ {t("booking.checkedIn")}</p>
          ) : (
            <>
              {b.venue.lat != null && b.venue.lng != null && (
                <LocationCheckin action={guestCheckInAction} bookingId={token}
                  labels={{ button: t("booking.checkinHere"), locating: t("booking.locating"), denied: t("booking.locationDenied") }} />
              )}
              {b.venue.partner && (
                <form action={guestCheckInAction} className="flex flex-wrap gap-2">
                  <input type="hidden" name="bookingId" value={token} />
                  <input name="code" placeholder={t("booking.checkinCode")} aria-label={t("booking.checkinCode")} className="flex-1" required />
                  <button className="btn btn-primary">{t("booking.checkin")}</button>
                </form>
              )}
            </>
          )}
        </section>
      )}
      {live && !checkinOpen && now < b.startAt && <p className="text-sm muted">{t("guest.checkinLater")}</p>}

      {live && (
        <SosButton bookingId={b.id} endpoint={`/api/guest/${token}`} wedajPhone={contactPhone()} labels={{
          sos: t("booking.sos"), hold: t("sos.hold"), note: t("booking.sosNote"), sent: t("booking.sosSent"), callPolice: t("sos.callPolice"),
          callWedaj: t("sos.callWedaj"), error: t("sos.error"), leave: t("sos.leave"), leaveNote: t("sos.leaveNote"), leaveSent: t("sos.leaveSent"), confirm: t("sos.confirm"),
        }} />
      )}

      <p className="text-sm">{t("guest.help")} <a className="font-bold underline" href={telLink(contactPhone())}>{contactPhone()}</a> · <a className="font-bold underline" href="tel:991">991</a></p>
    </div>
  );
}
