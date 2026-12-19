import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  cancelAction,
  checkInAction,
  shareMeetingAction,
  endMeetingAction,
  notHappenedAction,
  payAction,
  cbeTransferAction,
  requestPayoutAction,
  reportAction,
  respondAction,
  reviewAction,
  suggestTimeAction,
  answerSuggestionAction,
  safetyOkAction,
} from "@/app/actions/booking";
import { Chat } from "@/components/Chat";
import { SosButton } from "@/components/SosButton";
import { StatusBadge } from "@/components/StatusBadge";
import { getT } from "@/i18n";
import { requireUser, isAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { cbePaymentDetails, paymentsMode } from "@/lib/config";
import { canReportNotHappened, companionFeeForTime, feeFor, hasBothCheckins, meetingDurationMs, meetingEnd as meetingClockEnd, meetingStart } from "@/lib/fees";
import { photoUrl } from "@/lib/photos";
import { Avatar } from "@/components/Avatar";
import { LocationCheckin } from "@/components/LocationCheckin";
import { LiveLocation } from "@/components/LiveLocation";
import { contactPhone } from "@/lib/contact-info";
import { googleMapsLink } from "@/lib/geo";
import { bookingEvent, directionsLink, googleCalendarLink } from "@/lib/calendar";
import { guestPhoneVisible } from "@/lib/guest-rules";
import { ShareLink } from "@/components/ShareLink";
import { MeetingTimer } from "@/components/MeetingTimer";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Verified } from "@/components/Verified";
import { BookingError, bookingEnd, expireStaleRequests, halfwayTime, loadBookingFor } from "@/lib/bookings";
import { ethiopianTime, openStarts, shortAddis } from "@/lib/availability";
import { CATEGORIES, REPORT_CATEGORIES, isCategory } from "@/lib/constants";
import { formatEtb } from "@/lib/pricing";
import { formatAddis } from "@/lib/time";

const REPORT_LABELS: Record<string, string> = {
  SAFETY: "I felt unsafe",
  SEXUAL_REQUEST: "Request for sex or something physical",
  NO_SHOW: "The other person didn't come",
  RUDE: "Rude or disrespectful behaviour",
  PAYMENT: "Payment problem",
  OTHER: "Something else",
};

function durationLabel(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours} h${rest ? ` ${rest} min` : ""}` : `${minutes} min`;
}

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; notice?: string; code?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/bookings/${id}`);
  const { t } = await getT();
  await expireStaleRequests();
  let b;
  try {
    b = await loadBookingFor(user, id);
  } catch (e) {
    if (e instanceof BookingError) notFound();
    throw e;
  }

  const isCustomer = b.customerId === user.id;
  const isCompanion = b.companionId === user.id;
  const isParty = isCustomer || isCompanion;
  const other = isCustomer ? b.companion : b.customer;
  // Booked for a guest: the guest is the one who meets the local friend; the payer follows from their own account.
  const guest = b.guestName ? { name: b.guestName, phone: b.guestPhone } : null;
  const payerAway = isCustomer && !!guest;
  // What a companion sees about the customer before accepting (two-way safety).
  const customerHistory = isCompanion && b.status === "REQUESTED"
    ? {
        completed: await db.booking.count({ where: { customerId: b.customerId, status: "COMPLETED" } }),
        reportsAgainst: await db.report.count({ where: { booking: { customerId: b.customerId }, reporterId: { not: b.customerId }, status: { not: "RESOLVED" } } }),
      }
    : { completed: 0, reportsAgainst: 0 };
  const ended = b.status === "COMPLETED" || b.status === "ENDED_EARLY";
  const live = b.status === "PAID" || b.status === "IN_PROGRESS";
  const myCheckin = isCustomer ? b.customerCheckinAt : b.companionCheckinAt;
  const myShareToken = isCustomer ? b.shareToken : b.companionShareToken;
  const myLocation = isParty ? await db.meetingLocation.findUnique({ where: { bookingId_userId: { bookingId: b.id, userId: user.id } } }) : null;
  const iReviewed = b.reviews.some((r) => r.authorId === user.id);
  const now = new Date();
  const estimatedCompanionFee = paymentsMode() === "off" && b.status === "IN_PROGRESS"
    ? companionFeeForTime(b.companionFee, b.hours, meetingDurationMs(b, now))
    : null;
  const halfwayDue = b.status === "IN_PROGRESS" && !b.safetyCheckinAt && now >= halfwayTime(b);
  const hid = <input type="hidden" name="bookingId" value={b.id} />;
  const minsLeft = b.expiresAt ? Math.max(0, Math.round((b.expiresAt.getTime() - now.getTime()) / 60000)) : null;
  const leftText = minsLeft == null ? "" : minsLeft >= 60 ? `${Math.floor(minsLeft / 60)} h ${minsLeft % 60} min` : `${minsLeft} min`;
  const suggestOptions = isCompanion && b.status === "REQUESTED" && !b.proposedStartAt
    ? openStarts(await db.availability.findMany({ where: { profileId: b.companion.profile!.id } }), now, 7, b.hours).filter((o) => o.startAt.getTime() !== b.startAt.getTime()).slice(0, 20)
    : [];
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;

  // "What to do now": one orienting line at the top, so the current action isn't buried under every card.
  const checkinOpen = live && now >= new Date(b.startAt.getTime() - 30 * 60_000) && now < bookingEnd(b);
  const firstName = other.name.split(" ")[0];
  const nextStep: { text: string; sub?: string; href?: string; label?: string; tone: "go" | "wait" | "done" } | null =
    isCustomer && b.status === "ACCEPTED" ? { tone: "go", text: `Confirm and pay ${formatEtb(b.total)} to lock in your meeting.` }
      : payerAway && live ? { tone: "wait", text: `${guest!.name} has their own link to check in and get help. We'll tell you when they arrive.`, href: b.customerCheckinAt ? undefined : "#guest-link-card", label: b.customerCheckinAt ? undefined : "Guest link" }
        : b.status === "PAID" && !myCheckin && checkinOpen ? { tone: "go", text: `Arrived? Check in at ${b.venue.name}.`, href: "#checkin", label: t("booking.checkin") }
          : b.status === "PAID" && !myCheckin ? { tone: "wait", text: `You're confirmed for ${formatAddis(b.startAt)}.`, sub: "Check-in opens 30 minutes before you meet." }
            : b.status === "PAID" && myCheckin ? { tone: "wait", text: `You're checked in. Waiting for ${firstName} to check in too.` }
              : b.status === "IN_PROGRESS" && !payerAway ? { tone: "go", text: "Your meeting is on. Hold SOS any time you need help — our team sees it at once.", href: "#finish-meeting", label: t("booking.finish") }
                : isParty && ended && !iReviewed ? { tone: "done", text: "This meeting is finished — please rate it so we keep Wedaj safe.", href: "#rate", label: t("booking.rate") }
                  : null;
  const toneClass = { go: "border border-brand bg-brand-soft text-brand-dark", wait: "bg-soft", done: "bg-accent-soft text-accent-dark" };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Avatar name={other.name} hue={b.companion.profile?.avatarHue ?? 200} size={56} src={photoUrl(user, other, true)} />
          <div>
            <h1 className="text-2xl font-bold">
              {isCategory(b.category) ? CATEGORIES[b.category].label : b.category} with {isCompanion && guest ? guest.name : other.name}
            </h1>
            {!(isCompanion && guest) && <Verified label={t("browse.verified")} className="text-sm" />}
          </div>
        </div>
        <StatusBadge status={b.status} />
      </div>

      {nextStep && (
        <section className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 ${toneClass[nextStep.tone]}`} data-testid="booking-next">
          <div className="min-w-0">
            <p className="font-semibold">{nextStep.text}</p>
            {nextStep.sub && <p className="text-sm opacity-80">{nextStep.sub}</p>}
          </div>
          {nextStep.href && nextStep.label && (
            <a href={nextStep.href} className="btn btn-primary !min-h-0 shrink-0 !py-2" data-testid="booking-next-action">{nextStep.label} ↓</a>
          )}
        </section>
      )}

      {isParty && !payerAway && b.status === "IN_PROGRESS" && (
        <section id="finish-meeting" className="card scroll-mt-24 space-y-3 border-2 border-brand" data-testid="finish-meeting">
          <div>
            <h2 className="text-lg font-bold">{t("booking.finishHeading")}</h2>
            <p className="mt-1 text-sm muted">{t("booking.finishHelp")}</p>
          </div>
          <MeetingTimer startedAt={meetingStart(b).toISOString()} endsAt={meetingClockEnd(b).toISOString()} labels={{ title: t("booking.inProgress"), elapsed: t("booking.timeElapsed"), remaining: t("booking.timeRemaining"), timeUp: t("booking.timeUp") }} />
          {paymentsMode() === "off" && <p className="text-sm muted" data-testid="time-billing-note">{t("booking.timeBillingNote")}</p>}
          {halfwayDue && (
            <form action={safetyOkAction} className="rounded-xl bg-accent-soft p-3">
              {hid}
              <p className="mb-2">{t("booking.safetyPrompt")}</p>
              <button className="btn btn-primary">{t("booking.imOk")}</button>
            </form>
          )}
          <form action={endMeetingAction}>
            {hid}
            <ConfirmSubmit
              label={t("booking.finish")}
              className="btn btn-primary w-full"
              confirmMessage={t("booking.endConfirm")}
              confirm
              analyticsEvent="meeting_end"
            />
          </form>
        </section>
      )}

      <section className="card space-y-1" data-testid="booking-summary">
        {guest && (
          <p data-testid="guest-info">
            <strong>{t("guest.for")}:</strong> {guest.name}{isCompanion && <> ({t("guest.bookedBy").replace("{name}", b.customer.name)})</>}
            {(isCustomer || isAdmin(user) || (isCompanion && guestPhoneVisible(b, now))) && guest.phone
              ? <> · <a className="underline" href={`tel:${guest.phone}`} data-testid="guest-phone-shown">{guest.phone}</a></>
              : isCompanion && <span className="block text-xs muted">{t("guest.phoneLater")}</span>}
          </p>
        )}
        <p><strong>When:</strong> {formatAddis(b.startAt)} to {formatAddis(bookingEnd(b))} ({b.hours} h)</p>
        <p>
          <strong>Where:</strong> {b.venue.name}, {b.venue.address}{" "}
          <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${b.venue.partner ? "bg-brand-soft text-brand-dark" : "bg-accent-soft text-accent-dark"}`}>
            {b.venue.partner ? t("booking.partnerVenue") : b.venue.checked ? t("booking.publicPlace") : t("booking.newPlace")}
          </span>
        </p>
        {b.venue.lat != null && b.venue.lng != null && (
          <p>
            <a href={googleMapsLink({ lat: b.venue.lat, lng: b.venue.lng })} target="_blank" rel="noreferrer" className="underline" data-testid="maps-link">
              🗺️ {t("booking.openInMaps")}
            </a>
            {" · "}
            <a href={directionsLink({ lat: b.venue.lat, lng: b.venue.lng })} target="_blank" rel="noreferrer" className="underline" data-testid="directions-link">
              {t("cal.directions")}
            </a>
          </p>
        )}
        {isParty && ["REQUESTED", "ACCEPTED", "PAID", "IN_PROGRESS"].includes(b.status) && now < bookingEnd(b) && (
          <p className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-sm" data-testid="add-to-calendar">
            <span aria-hidden="true">📅</span>
            <a href={`/api/bookings/${b.id}/calendar`} download className="font-semibold text-brand underline" data-testid="calendar-ics">{t("cal.add")}</a>
            <a href={googleCalendarLink(bookingEvent(b, isCustomer ? other.name : (b.guestName ?? other.name), isCategory(b.category) ? CATEGORIES[b.category].label : b.category, origin))}
              target="_blank" rel="noreferrer" className="text-brand underline" data-testid="calendar-google">{t("cal.google")}</a>
          </p>
        )}
        {b.note && <p><strong>Note:</strong> {b.note}</p>}
        {paymentsMode() === "off"
          ? <>
              <p><strong>Price for this meeting:</strong> <strong>{formatEtb(b.companionFee)}</strong> ({ended && b.endedAt && hasBothCheckins(b) ? durationLabel(meetingDurationMs(b)) : `${b.hours} h`}), paid to {isCustomer ? b.companion.name : "you"} in person.</p>
              {isCompanion && (b.wedajFee > 0 || estimatedCompanionFee != null) && (
                <p className="text-sm" data-testid="fee-split">
                  {estimatedCompanionFee != null ? <>So far: <strong>{formatEtb(estimatedCompanionFee)}</strong> for the time counted · estimated Wedaj fee {formatEtb(feeFor(estimatedCompanionFee))}.</> : <>You keep <strong>{formatEtb(b.companionFee - b.wedajFee)}</strong> · Wedaj fee {formatEtb(b.wedajFee)} (10%), owed once the meeting is completed.</>}
                </p>
              )}
            </>
          : paymentsMode() === "cbe"
            ? <p><strong>Price:</strong> {formatEtb(b.companionFee)} + {formatEtb(b.serviceFee)} service + {formatEtb(b.transportFee)} transport = <strong>{formatEtb(b.total)}</strong>, {b.payment && ["HELD", "FROZEN", "PAID"].includes(b.payment.status) ? "paid to Wedaj by CBE" : "payable to Wedaj by CBE"}.</p>
            : <p><strong>Price:</strong> {formatEtb(b.companionFee)} + {formatEtb(b.serviceFee)} service + {formatEtb(b.transportFee)} transport = <strong>{formatEtb(b.total)}</strong></p>}
        {b.payment && <p><strong>Payment:</strong> <StatusBadge status={b.payment.status} /></p>}
        {isCompanion && b.payment && <p><strong>Your payout:</strong> {formatEtb(b.payment.payout)}</p>}
      </section>

      {payerAway && b.guestToken && !["CANCELLED", "DECLINED", "EXPIRED"].includes(b.status) && now < bookingEnd(b) && (() => {
        const url = `${origin}/guest/${b.guestToken}`;
        const msg = encodeURIComponent(`${t("guest.shareText")} ${url}`);
        return (
          <section id="guest-link-card" className="card space-y-2 scroll-mt-4" data-testid="guest-link-card">
            <h2 className="text-lg font-bold">{t("guest.linkTitle")}</h2>
            <p className="text-sm muted">{t("guest.linkText")}</p>
            <input readOnly value={url} aria-label={t("guest.linkTitle")} data-testid="guest-link" className="w-full" />
            <ShareLink url={url} text={t("guest.shareText")} label={t("guest.share")} copied={t("inv.copied")} testId="guest-share" />
            <div className="flex flex-wrap gap-2">
              <a className="btn btn-secondary !min-h-0 !py-2" href={`sms:${guest!.phone ?? ""}?&body=${msg}`}>SMS</a>
              <a className="btn btn-secondary !min-h-0 !py-2" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(t("guest.shareText"))}`} target="_blank" rel="noreferrer">Telegram</a>
              <a className="btn btn-secondary !min-h-0 !py-2" href={`https://wa.me/?text=${msg}`} target="_blank" rel="noreferrer">WhatsApp</a>
            </div>
            <p className="text-sm" data-testid="guest-arrived">{b.customerCheckinAt ? `✓ ${guest!.name} · ${t("booking.checkedIn")}` : t("guest.payerNote")}</p>
          </section>
        );
      })()}

      {paymentsMode() === "off" && ["REQUESTED", "PAID", "IN_PROGRESS"].includes(b.status) && (
        <p className="rounded-xl bg-accent-soft p-3" data-testid="direct-pay-note">{t("booking.directPay")}</p>
      )}

      {isCompanion && b.status === "REQUESTED" && (
        <section className="card">
          <p className="mb-2">{b.customer.name} ({t("browse.verified")}{b.customer.gender === "FEMALE" ? ", woman" : ""}) wants to meet. You can say no without giving a reason.</p>
          <p className="mb-3 text-sm muted" data-testid="customer-history">
            Member since {b.customer.createdAt.toISOString().slice(0, 10)} · {customerHistory.completed} completed meeting(s) on Wedaj
            {customerHistory.reportsAgainst > 0 ? ` · ${customerHistory.reportsAgainst} report(s) by local friends under review` : ""}
          </p>
          <label className="mb-3 flex items-start gap-2 text-sm">
            <input type="checkbox" name="platonic" form={`respond-${b.id}`} className="mt-1 h-5 w-5" />
            <span>{t("rules.platonicAgree")}</span>
          </label>
          <form action={respondAction} className="flex gap-3" id={`respond-${b.id}`}>
            {hid}
            <button name="answer" value="accept" className="btn btn-primary flex-1">{t("booking.accept")}</button>
            <button name="answer" value="decline" className="btn btn-ghost flex-1">{t("booking.decline")}</button>
          </form>
          {b.proposedStartAt ? (
            <p className="mt-3 text-sm font-semibold text-brand">You suggested {shortAddis(b.proposedStartAt)}. Waiting for {b.customer.name}.</p>
          ) : suggestOptions.length > 0 && (
            <form action={suggestTimeAction} className="mt-3 flex flex-wrap items-end gap-2" data-testid="suggest-form">
              {hid}
              <label className="flex-1 text-sm">Suggest another time instead
                <select name="startAt" className="mt-1">
                  {suggestOptions.map((o) => <option key={o.value} value={o.value}>{shortAddis(o.startAt)} ({ethiopianTime(o.startAt)})</option>)}
                </select>
              </label>
              <button className="btn btn-secondary !min-h-0 !py-2">Suggest</button>
            </form>
          )}
          {minsLeft != null && <p className="mt-3 text-sm text-accent-dark" data-testid="answer-within">Answer within {leftText}, or the request expires. Declining never hurts your ranking; not answering lowers your response rate.</p>}
        </section>
      )}

      {isCustomer && b.status === "REQUESTED" && (
        b.proposedStartAt ? (
          <section className="card space-y-3 border-brand" data-testid="suggested-time">
            <p className="font-bold">{b.companion.name} suggested a new time: {shortAddis(b.proposedStartAt)} ({ethiopianTime(b.proposedStartAt)})</p>
            <form action={answerSuggestionAction} className="flex gap-3">
              {hid}
              <button name="answer" value="accept" className="btn btn-primary flex-1">Accept new time</button>
              <button name="answer" value="decline" className="btn btn-ghost flex-1">No thanks</button>
            </form>
          </section>
        ) : minsLeft != null && (
          <p className="rounded-xl bg-accent-soft p-3 text-sm" data-testid="waiting-for">{b.companion.name} has {leftText} to answer. If not, the request ends and nothing is owed.</p>
        )
      )}

      {b.status === "EXPIRED" && (
        <p className="rounded-xl bg-soft p-3 text-sm" data-testid="expired-note">
          {isCustomer ? <>{b.companion.name} didn&apos;t answer in time, so this request ended. Nothing is owed. <Link href="/companions" className="underline">See who else is free</Link></> : "This request expired because it wasn't answered in time."}
        </p>
      )}

      {isCustomer && b.status === "ACCEPTED" && (
        <section className="card">
          {paymentsMode() === "cbe" ? (() => {
            const account = cbePaymentDetails();
            return b.payment?.status === "PENDING" ? (
              <p className="rounded-xl bg-accent-soft p-3" role="status">Transfer reference received. Wedaj will confirm the CBE payment before the meeting.</p>
            ) : (
              <div className="space-y-3">
                <h2 className="font-bold">Pay Wedaj by CBE transfer before the meeting</h2>
                {account.accountNumber && account.accountName ? (
                  <dl className="rounded-xl bg-soft p-3 text-sm"><dt>Account name</dt><dd className="font-semibold">{account.accountName}</dd><dt className="mt-2">CBE account</dt><dd className="font-semibold">{account.accountNumber}</dd></dl>
                ) : <p className="text-sm text-danger">CBE payment details are not set up yet. Contact Wedaj before transferring.</p>}
                <p className="text-sm">Transfer <strong>{formatEtb(b.total)}</strong>. We confirm it after checking the account.</p>
                {account.accountNumber && <form action={cbeTransferAction} className="space-y-2">{hid}<label className="block text-sm">CBE transaction reference<input name="reference" required minLength={4} maxLength={100} className="mt-1 w-full" autoComplete="off" /></label><button className="btn btn-primary w-full">I sent the transfer</button></form>}
              </div>
            );
          })() : <><form action={payAction}>{hid}<button className="btn btn-primary w-full">{t("booking.pay")} · {formatEtb(b.total)}</button></form><p className="mt-2 text-sm muted">{t("booking.payNote")}</p></>}
        </section>
      )}

      {isCompanion && ended && b.payment && ["HELD", "FROZEN"].includes(b.payment.status) && (
        <section className="card space-y-2" data-testid="payout-request">
          <h2 className="font-bold">Your payout: {formatEtb(b.payment.payout)}</h2>
          {b.payment.payoutPaidAt ? <p role="status">Payout sent{b.payment.payoutRef ? ` · CBE reference ${b.payment.payoutRef}` : ""}.</p> : b.payment.payoutRequestedAt ? <p role="status">Withdrawal requested. Wedaj will send your payout and update this booking.</p> : <form action={requestPayoutAction} className="space-y-2">{hid}{b.payment.provider === "CBE" && <><label className="block text-sm">CBE account holder name<input name="accountName" required minLength={3} maxLength={100} className="mt-1 w-full" autoComplete="name" /></label><label className="block text-sm">CBE account number<input name="accountNumber" inputMode="numeric" pattern="[0-9 ]{8,30}" required className="mt-1 w-full" autoComplete="off" /></label><p className="text-xs muted">Your payout details are only visible to you and the Wedaj admin handling payouts.</p></>}<button className="btn btn-primary w-full">Request withdrawal</button></form>}
        </section>
      )}

      {isParty && live && (
        <h2 id="safemeet" className="scroll-mt-4 pt-2 text-xl font-extrabold" data-testid="safemeet">SafeMeet</h2>
      )}

      {isParty && ["REQUESTED", "ACCEPTED", "PAID", "IN_PROGRESS"].includes(b.status) && (
        <section className="card space-y-2" id="share" data-testid="share-section">
          <h2 className="text-lg font-bold">{t("share.title")}</h2>
          <p className="text-sm muted">{t("share.text")}</p>
          {myShareToken ? (
            (() => {
              const url = `${origin}/share/${myShareToken}`;
              const msg = encodeURIComponent(`${t("share.message")} ${url}`);
              return (
                <div className="space-y-2">
                  <input readOnly value={url} aria-label={t("share.title")} data-testid="share-url" className="w-full" />
                  <div className="flex flex-wrap gap-2">
                    <a className="btn btn-secondary !min-h-0 !py-2" href={`sms:?&body=${msg}`}>SMS</a>
                    <a className="btn btn-secondary !min-h-0 !py-2" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(t("share.message"))}`} target="_blank" rel="noreferrer">Telegram</a>
                    <a className="btn btn-secondary !min-h-0 !py-2" href={`https://wa.me/?text=${msg}`} target="_blank" rel="noreferrer">WhatsApp</a>
                  </div>
                </div>
              );
            })()
          ) : (
            <form action={shareMeetingAction}>
              {hid}
              <button className="btn btn-secondary w-full" data-testid="share-button">{t("share.button")}</button>
            </form>
          )}
        </section>
      )}

      {isParty && !payerAway && live && (
        <section id="checkin" className="card space-y-3 scroll-mt-4">
          <h2 className="text-lg font-bold">{t("booking.checkin")}</h2>
          {myCheckin ? (
            <p className="font-bold text-brand" data-testid="checked-in">✓ {t("booking.checkedIn")}</p>
          ) : (
            <div className="space-y-3">
              {b.venue.lat != null && b.venue.lng != null && (
                <LocationCheckin
                  action={checkInAction}
                  bookingId={b.id}
                  labels={{ button: t("booking.checkinHere"), locating: t("booking.locating"), denied: t("booking.locationDenied") }}
                />
              )}
              {b.venue.partner && (
                <form action={checkInAction} className="flex flex-wrap gap-2">
                  {hid}
                  <input name="code" defaultValue={sp.code ?? ""} placeholder={t("booking.checkinCode")} aria-label={t("booking.checkinCode")} className="flex-1" required />
                  <button className="btn btn-primary">{t("booking.checkin")}</button>
                </form>
              )}
            </div>
          )}
          {myCheckin && b.status === "PAID" && <p className="muted">{t("booking.waiting")}</p>}
          {b.venue.partner && <p className="text-sm muted">{t("booking.codePhrase")}</p>}
        </section>
      )}

      {isParty && !payerAway && live && (
        <SosButton bookingId={b.id} wedajPhone={contactPhone()} labels={{
          sos: t("booking.sos"), hold: t("sos.hold"), note: t("booking.sosNote"), sent: t("booking.sosSent"), callPolice: t("sos.callPolice"),
          callWedaj: t("sos.callWedaj"), error: t("sos.error"), leave: t("sos.leave"), leaveNote: t("sos.leaveNote"), leaveSent: t("sos.leaveSent"), confirm: t("sos.confirm"),
        }} />
      )}

      {isParty && !payerAway && live && now.getTime() >= b.startAt.getTime() - 30 * 60_000 && now < new Date(bookingEnd(b).getTime() + 15 * 60_000) && (
        <LiveLocation bookingId={b.id} otherName={firstName} endsAt={new Date(bookingEnd(b).getTime() + 15 * 60_000).toISOString()} startOn={!!myLocation?.sharingWithParticipant}
          labels={{ title: t("live.title"), text: t("live.text"), on: t("live.on"), off: t("live.off"), sharing: t("live.sharing"), lastSent: t("live.lastSent"), denied: t("live.denied"), ended: t("live.ended"), otherTitle: t("live.otherTitle"), waitingOther: t("live.waitingOther"), otherUpdated: t("live.otherUpdated"), otherMap: t("live.otherMap") }} />
      )}

      {isParty && canReportNotHappened(b, now) && (
        <details className="card" data-testid="not-happened">
          <summary className="cursor-pointer font-semibold">The meeting didn&apos;t happen?</summary>
          <form action={notHappenedAction} className="mt-3 space-y-2">
            {hid}
            <p className="text-sm muted">{t("booking.noShowWindow")}</p>
            <p className="text-sm muted">{t("booking.noShowAuto")}</p>
            <select name="reason" defaultValue="The other person didn't come" aria-label="What happened">
              <option>The other person didn&apos;t come</option>
              <option>We agreed to cancel on the day</option>
              <option>I didn&apos;t feel safe and left before meeting</option>
              <option>Something else</option>
            </select>
            <button className="btn btn-ghost w-full">Report that it didn&apos;t happen</button>
          </form>
        </details>
      )}

      {isParty && ["REQUESTED", "ACCEPTED", "PAID"].includes(b.status) && now < b.startAt && (
        <form action={cancelAction} className="flex flex-wrap items-end gap-2">
          {hid}
          <label className="text-sm">Reason (optional)
            <select name="reason" defaultValue="" className="mt-1">
              <option value="">Prefer not to say</option>
              <option>My plans changed</option>
              <option>I&apos;m not feeling well</option>
              <option>Something about this booking felt wrong</option>
              <option>I booked by mistake</option>
            </select>
          </label>
          <button className="btn btn-ghost">{t("booking.cancel")}</button>
        </form>
      )}

      {isParty && ended && !iReviewed && (
        <section id="rate" className="card scroll-mt-4">
          <h2 className="mb-2 text-lg font-bold">{t("booking.rate")}</h2>
          <form action={reviewAction}>
            {hid}
            <fieldset className="field space-y-2 rounded-2xl bg-soft p-3" data-testid="private-questions">
              <legend className="label">Quick facts, private to the Wedaj safety team</legend>
              {[["onTime", `Did ${other.name} arrive on time?`], ["paidAsAgreed", isCustomer ? "Did you pay the agreed price, no more?" : "Were you paid the agreed price?"], ["feltSafe", "Did you feel safe and respected?"]].map(([k, q]) => (
                <div key={k} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>{q}</span>
                  <span className="flex gap-3">
                    <label className="flex items-center gap-1"><input type="radio" name={k} value="yes" /> Yes</label>
                    <label className="flex items-center gap-1"><input type="radio" name={k} value="no" /> No</label>
                  </span>
                </div>
              ))}
            </fieldset>
            <div className="field">
              <label className="label" htmlFor="stars">Stars</label>
              <select id="stars" name="stars" defaultValue="5">
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="comment">Comment (optional, shown once you have both reviewed)</label>
              <textarea id="comment" name="comment" maxLength={500} />
            </div>
            <button className="btn btn-primary">{t("booking.sendReview")}</button>
          </form>
        </section>
      )}
      {isParty && ended && iReviewed && <p className="muted">{t("booking.thanks")}</p>}
      {isCustomer && ended && (
        <Link href={`/companions/${b.companionId}`} className="btn btn-secondary w-full" data-testid="book-again">Book {b.companion.name} again</Link>
      )}

      {(isParty || isAdmin(user)) && ["REQUESTED", "ACCEPTED", "PAID", "IN_PROGRESS", "COMPLETED", "ENDED_EARLY"].includes(b.status) && (
        <section>
          <h2 className="mb-2 text-lg font-bold">{t("booking.chat")}</h2>
          <Chat
            bookingId={b.id}
            me={user.id}
            names={{ [b.customerId]: b.customer.name, [b.companionId]: b.companion.name }}
            isAdmin={isAdmin(user)}
            labels={{ send: t("booking.send"), note: t("booking.chatNote"), quick: [t("chat.onMyWay"), t("chat.late"), t("chat.here")] }}
            readOnly={!isParty}
          />
        </section>
      )}

      {isParty && ["PAID", "IN_PROGRESS", "COMPLETED", "ENDED_EARLY"].includes(b.status) && (
        <section className="card border-danger/40">
          <details>
            <summary className="cursor-pointer text-lg font-bold">{t("booking.report")}</summary>
            <p className="my-2 text-sm muted">{t("booking.reportNote")}</p>
            <form action={reportAction}>
              {hid}
              <div className="field">
                <label className="label" htmlFor="category">What happened?</label>
                <select id="category" name="category" defaultValue="SAFETY">
                  {REPORT_CATEGORIES.map((c) => <option key={c} value={c}>{REPORT_LABELS[c]}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="label" htmlFor="description">Tell us more</label>
                <textarea id="description" name="description" required minLength={5} maxLength={2000} />
              </div>
              <button className="btn btn-danger">{t("booking.sendReport")}</button>
            </form>
          </details>
          {b.reports.length > 0 && <p className="mt-2 text-sm">Reports on this booking: {b.reports.length} ({b.reports[0].status.toLowerCase()})</p>}
        </section>
      )}

      {isParty && !payerAway && b.status === "IN_PROGRESS" && (
        <div className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-2xl rounded-2xl border border-line bg-card/95 p-2 shadow-xl backdrop-blur sm:bottom-4" data-testid="finish-meeting-sticky">
          <form action={endMeetingAction}>
            {hid}
            <ConfirmSubmit
              label={t("booking.finish")}
              className="btn btn-primary w-full"
              confirmMessage={t("booking.endConfirm")}
              confirm
              analyticsEvent="meeting_end"
            />
          </form>
        </div>
      )}

      <p><Link href="/dashboard" className="text-brand underline">← {t("nav.dashboard")}</Link></p>
    </div>
  );
}
