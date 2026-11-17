import Link from "next/link";
import { notFound } from "next/navigation";
import {
  cancelAction,
  checkInAction,
  endMeetingAction,
  payAction,
  reportAction,
  respondAction,
  reviewAction,
  safetyOkAction,
} from "@/app/actions/booking";
import { Chat } from "@/components/Chat";
import { Notice } from "@/components/Notice";
import { SosButton } from "@/components/SosButton";
import { StatusBadge } from "@/components/StatusBadge";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { paymentsMode } from "@/lib/config";
import { BookingError, bookingEnd, halfwayTime, loadBookingFor } from "@/lib/bookings";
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
  const ended = b.status === "COMPLETED" || b.status === "ENDED_EARLY";
  const live = b.status === "PAID" || b.status === "IN_PROGRESS";
  const myCheckin = isCustomer ? b.customerCheckinAt : b.companionCheckinAt;
  const iReviewed = b.reviews.some((r) => r.authorId === user.id);
  const now = new Date();
  const halfwayDue = b.status === "IN_PROGRESS" && !b.safetyCheckinAt && now >= halfwayTime(b);
  const hid = <input type="hidden" name="bookingId" value={b.id} />;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">
          {isCategory(b.category) ? CATEGORIES[b.category].label : b.category} with {other.name}
        </h1>
        <StatusBadge status={b.status} />
      </div>
      <Notice error={sp.error} notice={sp.notice} />

      <section className="card space-y-1" data-testid="booking-summary">
        <p><strong>When:</strong> {formatAddis(b.startAt)} to {formatAddis(bookingEnd(b))} ({b.hours} h)</p>
        <p><strong>Where:</strong> {b.venue.name}, {b.venue.address}</p>
        {b.note && <p><strong>Note:</strong> {b.note}</p>}
        {paymentsMode() === "off"
          ? <p><strong>Companion&apos;s rate for this meeting:</strong> <strong>{formatEtb(b.companionFee)}</strong> ({b.hours} h). Wedaj charges no fee during the pilot.</p>
          : <p><strong>Price:</strong> {formatEtb(b.companionFee)} + {formatEtb(b.serviceFee)} service + {formatEtb(b.transportFee)} transport = <strong>{formatEtb(b.total)}</strong></p>}
        {b.payment && <p><strong>Payment:</strong> <StatusBadge status={b.payment.status} /></p>}
        {isCompanion && b.payment && <p><strong>Your payout:</strong> {formatEtb(b.payment.payout)}</p>}
      </section>

      {paymentsMode() === "off" && ["REQUESTED", "PAID", "IN_PROGRESS"].includes(b.status) && (
        <p className="rounded-xl bg-amber-50 p-3" data-testid="direct-pay-note">{t("booking.directPay")}</p>
      )}

      {isCompanion && b.status === "REQUESTED" && (
        <section className="card">
          <p className="mb-3">{b.customer.name} (ID verified{b.customer.gender === "FEMALE" ? ", woman" : ""}) wants to meet. You can say no without giving a reason.</p>
          <form action={respondAction} className="flex gap-3">
            {hid}
            <button name="answer" value="accept" className="btn btn-primary flex-1">{t("booking.accept")}</button>
            <button name="answer" value="decline" className="btn btn-ghost flex-1">{t("booking.decline")}</button>
          </form>
        </section>
      )}

      {isCustomer && b.status === "ACCEPTED" && (
        <section className="card">
          <form action={payAction}>
            {hid}
            <button className="btn btn-primary w-full">{t("booking.pay")} · {formatEtb(b.total)}</button>
          </form>
          <p className="mt-2 text-sm muted">{t("booking.payNote")}</p>
        </section>
      )}

      {isParty && live && (
        <section className="card space-y-3">
          <h2 className="text-lg font-bold">{t("booking.checkin")}</h2>
          {myCheckin ? (
            <p className="font-bold text-brand" data-testid="checked-in">✓ {t("booking.checkedIn")}</p>
          ) : (
            <form action={checkInAction} className="flex flex-wrap gap-2">
              {hid}
              <input name="code" defaultValue={sp.code ?? ""} placeholder={t("booking.checkinCode")} aria-label={t("booking.checkinCode")} className="flex-1" required />
              <button className="btn btn-primary">{t("booking.checkin")}</button>
            </form>
          )}
          {myCheckin && b.status === "PAID" && <p className="muted">{t("booking.waiting")}</p>}
          <p className="text-sm muted">{t("booking.codePhrase")}</p>
        </section>
      )}

      {isParty && b.status === "IN_PROGRESS" && (
        <section className="card space-y-3">
          {halfwayDue && (
            <form action={safetyOkAction} className="rounded-xl bg-amber-50 p-3">
              {hid}
              <p className="mb-2">{t("booking.safetyPrompt")}</p>
              <button className="btn btn-primary">{t("booking.imOk")}</button>
            </form>
          )}
          <form action={endMeetingAction}>
            {hid}
            <button className="btn btn-secondary w-full">{now < bookingEnd(b) ? t("booking.leave") : t("booking.end")}</button>
          </form>
          <p className="text-sm muted">{t("booking.leaveNote")}</p>
        </section>
      )}

      {isParty && live && <SosButton bookingId={b.id} label={t("booking.sos")} note={t("booking.sosNote")} sentText={t("booking.sosSent")} />}

      {isParty && ["REQUESTED", "ACCEPTED", "PAID"].includes(b.status) && now < b.startAt && (
        <form action={cancelAction}>
          {hid}
          <button className="btn btn-ghost">{t("booking.cancel")}</button>
        </form>
      )}

      {isParty && ended && !iReviewed && (
        <section className="card">
          <h2 className="mb-2 text-lg font-bold">{t("booking.rate")}</h2>
          <form action={reviewAction}>
            {hid}
            <div className="field">
              <label className="label" htmlFor="stars">Stars</label>
              <select id="stars" name="stars" defaultValue="5">
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="comment">Comment (optional)</label>
              <textarea id="comment" name="comment" maxLength={500} />
            </div>
            <button className="btn btn-primary">{t("booking.submit")}</button>
          </form>
        </section>
      )}
      {isParty && ended && iReviewed && <p className="muted">{t("booking.thanks")}</p>}


      {(isParty || user.role === "ADMIN") && ["REQUESTED", "ACCEPTED", "PAID", "IN_PROGRESS", "COMPLETED", "ENDED_EARLY"].includes(b.status) && (
        <section>
          <h2 className="mb-2 text-lg font-bold">{t("booking.chat")}</h2>
          <Chat
            bookingId={b.id}
            me={user.id}
            names={{ [b.customerId]: b.customer.name, [b.companionId]: b.companion.name }}
            isAdmin={user.role === "ADMIN"}
            labels={{ send: t("booking.send"), note: t("booking.chatNote") }}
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
              <button className="btn btn-danger">{t("booking.submit")}</button>
            </form>
          </details>
          {b.reports.length > 0 && <p className="mt-2 text-sm">Reports on this booking: {b.reports.length} ({b.reports[0].status.toLowerCase()})</p>}
        </section>
      )}

      <p><Link href="/dashboard" className="text-brand underline">← {t("nav.dashboard")}</Link></p>
    </div>
  );
}
