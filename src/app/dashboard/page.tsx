import Link from "next/link";
import { NotificationSettings } from "@/components/NotificationSettings";
import { confirmAvailabilityAction, saveAvailabilityAction, saveBoundariesAction, toggleAvailability } from "@/app/actions/profile";
import { StatusBadge } from "@/components/StatusBadge";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { isAvailabilityFresh, WEEKDAYS, shortAddis } from "@/lib/availability";
import { autoCompleteMeetings, companionFees, expireStaleRequests } from "@/lib/bookings";
import { wedajTelebirr } from "@/lib/fees";
import { CATEGORIES, isCategory } from "@/lib/constants";
import { db } from "@/lib/db";
import { formatEtb } from "@/lib/pricing";
import { formatAddis } from "@/lib/time";
import { profileStatus } from "@/lib/profile-quality";
import { replyLabel, responseRate, typicalReplyMinutes } from "@/lib/trust";

export const dynamic = "force-dynamic";

function timeLeft(until: Date, now: Date) {
  const mins = Math.max(0, Math.round((until.getTime() - now.getTime()) / 60000));
  return mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`;
}

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  
  const { t } = await getT();
  const now = new Date();
  await expireStaleRequests(now);
  await autoCompleteMeetings(now);
  const fees = user.profile ? await companionFees(user.id, now) : null;
  const paidFees = user.profile
    ? await db.booking.aggregate({ where: { companionId: user.id, feePaidAt: { not: null } }, _sum: { wedajFee: true } })
    : null;
  const bookings = await db.booking.findMany({
    where: { OR: [{ customerId: user.id }, { companionId: user.id }] },
    include: { customer: true, companion: true, venue: true },
    orderBy: { startAt: "desc" },
  });
  const done = new Set(["COMPLETED", "ENDED_EARLY", "CANCELLED", "DECLINED", "EXPIRED"]);
  const active = bookings.filter((b) => !done.has(b.status)).sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const past = bookings.filter((b) => done.has(b.status));

  const row = (b: (typeof bookings)[number]) => {
    const iAmCustomer = b.customerId === user.id;
    const other = iAmCustomer ? b.companion : b.customer;
    const waiting = b.status === "REQUESTED" && b.expiresAt && !b.proposedStartAt;
    return (
      <li key={b.id} className="card space-y-2" data-testid="booking-row">
        <Link href={`/bookings/${b.id}`} className="flex flex-wrap items-center justify-between gap-2 hover:text-brand">
          <span>
            <span className="block font-bold">{other.name} · {isCategory(b.category) ? CATEGORIES[b.category].label : b.category}</span>
            <span className="text-sm muted">{formatAddis(b.startAt)} · {b.hours} h · {b.venue.name}</span>
          </span>
          <StatusBadge status={b.status} />
        </Link>
        {waiting && (
          <p className="text-sm text-accent-dark" data-testid="expires-in">
            {iAmCustomer ? `${other.name} has ${timeLeft(b.expiresAt!, now)} to answer. If not, the request ends and nothing is owed.` : `Answer within ${timeLeft(b.expiresAt!, now)}, or the request expires.`}
          </p>
        )}
        {b.status === "REQUESTED" && b.proposedStartAt && (
          <p className="text-sm font-semibold text-brand">{iAmCustomer ? `${other.name} suggested ${shortAddis(b.proposedStartAt)}. Open to answer.` : `You suggested ${shortAddis(b.proposedStartAt)}. Waiting for ${other.name}.`}</p>
        )}
        {b.status === "EXPIRED" && iAmCustomer && <p className="text-sm muted">{other.name} didn&apos;t answer in time. <Link href="/companions" className="underline">See who else is free</Link></p>}
        {iAmCustomer && (b.status === "COMPLETED" || b.status === "ENDED_EARLY") && (
          <Link href={`/companions/${b.companionId}`} className="btn btn-primary !min-h-0 !py-2 text-sm" data-testid="book-again">Book {other.name} again</Link>
        )}
      </li>
    );
  };

  let companion: null | {
    rate: number | null; reply: string | null; completed: number; earnings: number;
    slots: { weekday: number; startMin: number; endMin: number }[];
  } = null;
  if (user.profile) {
    const mine = bookings.filter((b) => b.companionId === user.id);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const slots = await db.availability.findMany({ where: { profileId: user.profile.id } });
    const recent = mine.filter((b) => b.createdAt.getTime() > now.getTime() - 90 * 86400000);
    companion = {
      rate: responseRate(recent),
      reply: replyLabel(typicalReplyMinutes(recent)),
      completed: mine.filter((b) => b.status === "COMPLETED" || b.status === "ENDED_EARLY").length,
      earnings: mine.filter((b) => (b.status === "COMPLETED" || b.status === "ENDED_EARLY") && b.startAt >= monthStart).reduce((s, b) => s + b.companionFee, 0),
      slots,
    };
  }
  const hours = Array.from({ length: 14 }, (_, i) => i + 8); // 8..21
  const favs = await db.favorite.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" } });
  const favUsers = favs.length ? await db.user.findMany({ where: { id: { in: favs.map((f) => f.companionId) }, banned: false }, select: { id: true, name: true } }) : [];

  const v = user.verificationStatus;
  const isCompanion = !!user.profile;
  const photoLabel = user.photo ? t("ck.photoOk") : user.pendingPhoto ? t("ck.photoWait") : user.photoStatus === "REJECTED" ? t("ck.photoBad") : t("ck.photoAdd");
  const galleryApproved = isCompanion ? await db.galleryPhoto.count({ where: { userId: user.id, status: "APPROVED" } }) : 0;
  const galleryPending = isCompanion ? await db.galleryPhoto.count({ where: { userId: user.id, status: "PENDING" } }) : 0;
  const ps = isCompanion
    ? profileStatus({
      bio: user.profile!.bio, hasApprovedPhoto: !!user.photo || galleryApproved > 0, hasPendingPhoto: !!user.pendingPhoto || galleryPending > 0,
      verification: v, available: user.profile!.available, feeOverdue: !!fees?.overdue,
    })
    : null;
  const checklist: { label: string; state: "done" | "wait" | "todo"; href?: string; action?: string }[] = [
    { label: t("ck.created"), state: "done" },
    ...(isCompanion ? [{ label: t("ck.profile"), state: "done" as const, href: "/profile", action: t("ck.edit") }] : []),
    { label: photoLabel, state: user.photo ? "done" : user.pendingPhoto ? "wait" : "todo", href: "/profile", action: user.photo || user.pendingPhoto ? t("ck.change") : t("ck.add") },
    v === "APPROVED" ? { label: t("ck.idOk"), state: "done" } : v === "PENDING" ? { label: t("ck.idWait"), state: "wait" } : { label: v === "REJECTED" ? t("ck.idBad") : t("ck.idDo"), state: "todo", href: "/verify", action: t("ck.verify") },
    isCompanion
      ? ps!.status === "LIVE" ? { label: t("ck.visible"), state: "done", href: `/companions/${user.id}`, action: t("ck.view") } : { label: t("ck.visibleSoon"), state: "wait" }
      : v === "APPROVED" ? { label: t("ck.book"), state: "todo", href: "/", action: t("ck.find") } : { label: t("ck.bookSoon"), state: "wait", href: "/", action: t("ck.look") },
  ];

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-bold">{t("dash.title")}</h1>
      {ps && (
        <section className={`card mb-4 space-y-2 border-2 ${ps.status === "LIVE" ? "border-brand" : ps.status === "PAUSED" ? "border-line" : "border-accent"}`} data-testid="profile-status" data-status={ps.status}>
          <h2 className="flex items-center justify-between gap-2 text-lg font-bold">
            <span>{t("ps.title")}</span>
            <span className={`pill ${ps.status === "LIVE" ? "bg-brand text-white" : "bg-soft text-ink"}`}>{t(`ps.${ps.status}`)}</span>
          </h2>
          <p className="text-sm">{t(`ps.${ps.status}.text`)}</p>
          {ps.missing.length > 0 && (
            <ul className="space-y-1 text-sm" data-testid="profile-missing">
              {ps.missing.map((m) => (
                <li key={m}>⬜ {t(`ps.miss.${m}`)} <Link href={m === "id" ? "/verify" : "/profile"} className="font-semibold text-brand underline">{t("ps.fix")}</Link></li>
              ))}
            </ul>
          )}
        </section>
      )}
      <section className="card mb-5 space-y-2" data-testid="account-checklist">
        <h2 className="text-lg font-bold">{t("ck.title")}</h2>
        <ul className="space-y-2">
          {checklist.map((c) => (
            <li key={c.label} className="flex items-center justify-between gap-3">
              <span><span aria-hidden="true">{c.state === "done" ? "✅" : c.state === "wait" ? "⏳" : "⬜"}</span> {c.label}</span>
              {c.href && <Link href={c.href} className={`btn !min-h-0 !py-2 text-sm ${c.state === "todo" ? "btn-primary" : "btn-ghost"}`}>{c.action}</Link>}
            </li>
          ))}
        </ul>
      </section>

      {companion && user.profile && (
        <section className="mb-6 space-y-4" data-testid="companion-panel">
          <div className="grid grid-cols-3 gap-2">
            <Link href="/dashboard/earnings" className="card !p-3 hover:border-ink-2" data-testid="earnings-link"><span className="block text-xs muted">Agreed this month</span><strong>{formatEtb(companion.earnings)}</strong><span className="block text-xs text-brand underline">See earnings ›</span></Link>
            <div className="card !p-3"><span className="block text-xs muted">Response rate</span><strong>{companion.rate == null ? "New" : `${companion.rate}%`}</strong></div>
            <div className="card !p-3"><span className="block text-xs muted">Completed</span><strong>{companion.completed}</strong></div>
          </div>
          {companion.reply && <p className="text-sm muted">{companion.reply}. Declining is fine; not answering lowers your response rate.</p>}

          {fees && (
            <section className={`card space-y-2 ${fees.overdue ? "border-2 border-danger" : fees.warn ? "border-2 border-accent" : ""}`} data-testid="fees-card">
              <h2 className="flex justify-between text-lg font-bold"><span>{t("fee.title")}</span><span>{formatEtb(fees.owed)}</span></h2>
              {fees.owed === 0 ? (
                <p className="text-sm muted">{t("fee.none")}</p>
              ) : (
                <>
                  <p className="text-sm">{t("fee.owed").replace("{n}", String(fees.count))}</p>
                  <p className="rounded-xl bg-soft p-3 text-sm">
                    {t("fee.how")} <strong className="whitespace-nowrap text-base">{wedajTelebirr()}</strong>. {t("fee.reason")} <strong>{user.phone ?? user.email}</strong>.
                  </p>
                  {fees.overdue
                    ? <p className="text-sm font-semibold text-danger" data-testid="fee-overdue">{t("fee.overdue")}</p>
                    : <p className={`text-sm ${fees.warn ? "font-semibold text-accent-dark" : "muted"}`}>{t("fee.dueBy")} {shortAddis(fees.dueBy!)}.</p>}
                </>
              )}
              {!!paidFees?._sum.wedajFee && <p className="text-xs muted">{t("fee.paidSoFar")} {formatEtb(paidFees._sum.wedajFee)}</p>}
            </section>
          )}

          <form action={toggleAvailability} className="card flex items-center justify-between gap-3">
            <span>{user.profile.available ? "Bookings are on." : "You are paused and hidden."}</span>
            <button className="btn btn-secondary" data-analytics-event={user.profile.available ? "dashboard_pause_bookings" : "dashboard_resume_bookings"}>{user.profile.available ? "Pause bookings" : "Resume bookings"}</button>
          </form>

          <form action={saveAvailabilityAction} id="free-times" className="card scroll-mt-4 space-y-3" data-testid="availability-form">
            <h2 className="text-lg font-bold">When you&apos;re free (Addis time)</h2>
            {companion.slots.length > 0 && user.profile.slotsSetAt && !isAvailabilityFresh(user.profile.slotsSetAt, now) && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-accent-soft p-3" data-testid="availability-stale">
                <p className="text-sm">Your listed open times are over 14 days old. Confirm them to show customers your next available time.</p>
                <button type="submit" formAction={confirmAvailabilityAction} className="btn btn-secondary !min-h-0 !py-2" data-analytics-event="dashboard_confirm_times">Confirm times</button>
              </div>
            )}
            {!companion.slots.length && (
              <p className="rounded-xl bg-accent-soft p-3 text-sm font-semibold" data-testid="no-slots">You have no open times, so customers can&apos;t book you. Add at least one day below.</p>
            )}
            {WEEKDAYS.map((day, d) => {
              const s = companion!.slots.find((x) => x.weekday === d);
              return (
                <div key={day} className="grid grid-cols-[1fr_auto_auto] items-center gap-2 text-sm">
                  <label className="flex items-center gap-2"><input type="checkbox" name={`on${d}`} defaultChecked={!!s} className="h-5 w-5" /> {day}</label>
                  <select name={`from${d}`} defaultValue={s ? s.startMin / 60 : 14} aria-label={`${day} from`}>
                    {hours.slice(0, -1).map((h) => <option key={h} value={h}>{h}:00</option>)}
                  </select>
                  <select name={`to${d}`} defaultValue={s ? s.endMin / 60 : 18} aria-label={`${day} until`}>
                    {hours.slice(1).map((h) => <option key={h} value={h}>{h}:00</option>)}
                  </select>
                </div>
              );
            })}
            <button className="btn btn-primary w-full" data-testid="save-availability" data-analytics-event="dashboard_save_times">Save open times</button>
          </form>

          <form action={saveBoundariesAction} id="boundaries" className="card scroll-mt-4 space-y-2" data-testid="boundaries-form">
            <h2 className="text-lg font-bold">My boundaries</h2>
            <label className="flex items-center gap-2"><input type="checkbox" name="womenOnly" defaultChecked={user.profile.womenOnly} className="h-5 w-5" /> {t("companion.womenOnly")}</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="publicPlaces" defaultChecked={user.profile.publicPlaces} className="h-5 w-5" /> Also meet at public places members add on the map</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="pauseRepeat" defaultChecked={user.profile.pauseRepeat} className="h-5 w-5" /> Don&apos;t accept repeat bookings from the same person</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="daytimeOnly" defaultChecked={user.profile.daytimeOnly} className="h-5 w-5" data-testid="daytime-only" /> Daytime only (meetings end by 6 pm)</label>
            <label className="flex items-center justify-between gap-2">
              <span>Longest meeting</span>
              <select name="maxHours" defaultValue={user.profile.maxHours ?? ""} className="!w-auto" data-testid="max-hours" data-analytics-event="dashboard_max_hours_select">
                <option value="">No limit</option>
                {[1, 2, 3, 4, 5, 6].map((h) => <option key={h} value={h}>{h} hour{h > 1 ? "s" : ""}</option>)}
              </select>
            </label>
            <button className="btn btn-secondary" data-analytics-event="dashboard_save_boundaries">Save boundaries</button>
            {process.env.SAFETY_TELEGRAM && (
              <p className="text-sm"><a className="underline" href={`https://t.me/${process.env.SAFETY_TELEGRAM.replace(/^@/, "")}`} target="_blank" rel="noreferrer">Talk to the safety team on Telegram</a></p>
            )}
          </form>
        </section>
      )}

      {user.profile && <div className="mb-6"><NotificationSettings user={user} t={t} back="/dashboard" /></div>}

      <h2 className="mb-2 text-lg font-bold">{t("dash.active")}</h2>
      {active.length === 0 ? (
        <div className="mb-6 space-y-3" data-testid="dash-empty">
          <p className="muted">{t("dash.none")}</p>
          {!user.profile && <Link href="/" className="btn btn-primary w-full sm:w-auto" data-testid="dash-find">{t("dash.findCta")}</Link>}
        </div>
      ) : <ul className="mb-6 space-y-3">{active.map(row)}</ul>}
      {past.length > 0 && (<><h2 className="mb-2 text-lg font-bold">{t("dash.past")}</h2><ul className="space-y-3">{past.map(row)}</ul></>)}
      {favUsers.length > 0 && (
        <section className="mt-6" data-testid="saved">
          <h2 className="mb-2 text-lg font-bold">Saved local friends</h2>
          <div className="flex flex-wrap gap-2">
            {favUsers.map((f) => <Link key={f.id} href={`/companions/${f.id}`} className="rounded-full border border-line bg-white px-3 py-2 text-sm">♥ {f.name}</Link>)}
          </div>
        </section>
      )}
    </div>
  );
}
