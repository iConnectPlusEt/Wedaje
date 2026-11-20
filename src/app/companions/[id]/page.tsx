import Link from "next/link";
import { notFound } from "next/navigation";
import { requestBookingAction } from "@/app/actions/booking";
import { toggleFavoriteAction } from "@/app/actions/profile";
import { lastActiveLabel, replyLabel, responseRate, typicalReplyMinutes } from "@/lib/trust";
import { BookingStepper } from "@/components/BookingStepper";
import { ethiopianTime, hoursAvailableFrom, openStarts } from "@/lib/availability";
import { SERVICE_FEE_ETB, TRANSPORT_FEE_ETB } from "@/lib/pricing";
import { isReviewPublic } from "@/lib/trust";
import { Avatar } from "@/components/Avatar";
import { Notice } from "@/components/Notice";
import { Stars } from "@/components/Stars";
import { getT } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { CATEGORIES, isCategory } from "@/lib/constants";
import { paymentsMode } from "@/lib/config";
import { photoUrl } from "@/lib/photos";
import { db } from "@/lib/db";
import { formatEtb } from "@/lib/pricing";

export default async function CompanionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; venue?: string }> }) {
  const { id } = await params;
  const { error, venue: pickedVenue } = await searchParams;
  const { t, lang } = await getT();
  const me = await getCurrentUser();
  const u = await db.user.findUnique({
    where: { id },
    include: {
      profile: { include: { slots: true } },
      reviewsReceived: { orderBy: { createdAt: "desc" }, take: 20, include: { author: { select: { name: true } }, booking: { select: { reviews: { select: { authorId: true } } } } } },
    },
  });
  if (!u || u.role !== "COMPANION" || !u.profile || u.banned || u.verificationStatus !== "APPROVED") notFound();
  const p = u.profile;
  // Partner venues always; public places people added on the map only if this companion accepts them.
  const venues = await db.venue.findMany({
    where: { safeVenue: true, ...(p.publicPlaces ? {} : { partner: true }) },
    orderBy: [{ partner: "desc" }, { name: "asc" }],
  });
  const partnerVenues = venues.filter((v) => v.partner);
  const publicPlaces = venues.filter((v) => !v.partner);
  const addPlaceHref = `/places/new?next=${encodeURIComponent(`/companions/${u.id}`)}`;
  const now = new Date();
  // Two-sided reviews appear only once both people reviewed, or after 14 days.
  const reviews = u.reviewsReceived.filter((r) => isReviewPublic(r, r.booking.reviews, now)).slice(0, 10);
  const count = reviews.length;
  const avg = count ? reviews.reduce((s, r) => s + r.stars, 0) / count : null;
  const history = await db.booking.findMany({ where: { companionId: u.id, createdAt: { gte: new Date(now.getTime() - 90 * 86400000) } }, select: { createdAt: true, respondedAt: true, status: true } });
  const rate = responseRate(history);
  const reply = replyLabel(typicalReplyMinutes(history));
  const active = lastActiveLabel(u.lastActiveAt, now);
  const completedCount = await db.booking.count({ where: { companionId: u.id, status: { in: ["COMPLETED", "ENDED_EARLY"] } } });
  const isFav = me ? !!(await db.favorite.findUnique({ where: { userId_companionId: { userId: me.id, companionId: u.id } } })) : false;
  const busy = await db.booking.findMany({
    where: { companionId: u.id, status: { in: ["REQUESTED", "ACCEPTED", "PAID", "IN_PROGRESS"] }, startAt: { gte: new Date(now.getTime() - 8 * 3600000) } },
    select: { startAt: true, hours: true },
  });
  const starts = openStarts(p.slots, now, 7, 1)
    .filter((o) => !busy.some((b) => o.startAt < new Date(b.startAt.getTime() + b.hours * 3600000) && b.startAt < new Date(o.startAt.getTime() + 3600000)))
    .map((o) => ({
      value: o.value, day: o.value.slice(0, 10),
      dayLabel: new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Addis_Ababa", weekday: "short", day: "numeric", month: "short" }).format(o.startAt),
      label: new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Addis_Ababa", hour: "numeric", minute: "2-digit", hour12: true }).format(o.startAt),
      ethiopian: ethiopianTime(o.startAt), maxHours: hoursAvailableFrom(p.slots, o.startAt),
    }));
  const categories = p.categories.split(",").filter(isCategory);

  if (!me) {
    // Visitors see enough to decide (photo, name, area, activities, rate). The rest needs a free account,
    // so strangers can't copy companions' details or watch their open times.
    return (
      <div className="mx-auto max-w-2xl space-y-5" data-testid="public-profile">
        <div className="flex items-center gap-4">
          <Avatar name={u.name} hue={p.avatarHue} size={88} src={photoUrl(me, u)} />
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-2xl font-bold [overflow-wrap:normal] sm:text-3xl">{u.name} {count === 0 && <span className="ml-1 rounded-full bg-green-100 px-2 py-0.5 align-middle text-xs font-bold text-green-900">{t("trust.new")}</span>}</h1>
            <p className="text-brand">✓ {t("browse.verified")}</p>
            <p className="muted">{p.areas.split(",").join(", ")} · {p.languages.split(",").join(", ")}</p>
            <p className="text-lg font-bold">{formatEtb(p.hourlyRate)} / {t("browse.perHour")}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((c) => <span key={c} className="rounded-full border border-line bg-white px-3 py-1 text-sm">{lang === "am" ? CATEGORIES[c].labelAm : CATEGORIES[c].label}</span>)}
        </div>
        <section className="card relative overflow-hidden" data-testid="profile-lock">
          <div aria-hidden="true" className="space-y-2 blur-sm select-none muted">
            <p>{t("lock.about")}</p>
            <p>{t("lock.times")}</p>
            <p>{t("lock.reviews")}</p>
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[rgba(251,248,243,0.75)] p-4 text-center">
            <strong className="text-lg">{t("lock.title")}</strong>
            <span className="text-sm">{t("lock.why")}</span>
            <Link href={`/signup?next=/companions/${u.id}`} className="btn btn-primary">{t("lock.signup")}</Link>
            <Link href={`/login?next=/companions/${u.id}`} className="text-sm underline">{t("lock.login")}</Link>
          </div>
        </section>
        <p className="text-sm muted">{t("lock.platonic")}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-start gap-4">
        <Avatar name={u.name} hue={p.avatarHue} size={88} src={photoUrl(me, u)} />
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-2xl font-bold [overflow-wrap:normal] sm:text-3xl">{u.name} {count === 0 && <span className="ml-1 rounded-full bg-green-100 px-2 py-0.5 align-middle text-xs font-bold text-green-900">{t("trust.new")}</span>}</h1>
          {count > 0 && <Stars value={avg} count={count} />}
          <p className="text-brand">✓ {t("browse.verified")}</p>
          <p className="text-sm muted" data-testid="trust-line">{[reply, active, completedCount ? `${completedCount} completed meeting${completedCount === 1 ? "" : "s"}` : null, rate != null ? `${rate}% response rate` : null].filter(Boolean).join(" · ")}</p>
          <form action={toggleFavoriteAction}>
            <input type="hidden" name="companionId" value={u.id} />
            <button className="btn btn-ghost !min-h-0 !px-3 !py-1.5 text-sm" data-testid="favorite">{isFav ? "♥ Saved" : "♡ Save"}</button>
          </form>
        </div>
      </div>
      {(p.personality || p.interests) && (
        <div className="flex flex-wrap gap-2">
          {[...p.personality.split(","), ...p.interests.split(",")].filter(Boolean).map((tag) => <span key={tag} className="rounded-full border border-line bg-white px-3 py-1 text-sm">{tag}</span>)}
        </div>
      )}
      {!u.photo && <p className="muted text-sm">{t("profile.noPhotoYet")}</p>}
      <p className="text-lg">{p.bio}</p>
      <dl className="card grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="font-bold">Languages</dt><dd>{p.languages.split(",").join(", ")}</dd>
        <dt className="font-bold">Areas</dt><dd>{p.areas.split(",").join(", ")}</dd>
        <dt className="font-bold">Rate</dt><dd>{formatEtb(p.hourlyRate)} / {t("browse.perHour")}</dd>
        {p.womenOnly && (<><dt className="font-bold">Note</dt><dd>{t("browse.womenOnly")}</dd></>)}
      </dl>

      <section>
        <h2 className="mb-3 text-xl font-bold">{t("profile.book")}</h2>
        <Notice error={error} />
        {!me ? (
          <Link href={`/login?next=/companions/${u.id}`} className="btn btn-primary">{t("profile.loginToBook")}</Link>
        ) : me.verificationStatus !== "APPROVED" ? (
          <Link href="/verify" className="btn btn-primary">{t("profile.verifyToBook")}</Link>
        ) : venues.length === 0 ? (
          <div className="card space-y-3" data-testid="no-venues">
            <p>{p.publicPlaces ? t("profile.noVenuesAddOne") : me.role === "ADMIN" ? t("profile.noVenuesAdmin") : t("profile.noVenues")}</p>
            {p.publicPlaces && <Link href={addPlaceHref} className="btn btn-primary" data-testid="add-place">{t("profile.addPlace")}</Link>}
            {me.role === "ADMIN" && <Link href="/admin" className="btn btn-ghost">Open the admin dashboard</Link>}
          </div>
        ) : (
          <BookingStepper
            action={requestBookingAction}
            companionId={u.id}
            companionName={u.name}
            activities={categories.map((c) => ({ key: c, label: lang === "am" ? CATEGORIES[c].labelAm : CATEGORIES[c].label, detail: lang === "am" ? CATEGORIES[c].detailAm : CATEGORIES[c].detail, minHours: CATEGORIES[c].minHours }))}
            starts={starts}
            places={[...partnerVenues, ...publicPlaces].map((v) => ({ id: v.id, name: `${v.name} (${v.area})`, partner: v.partner, tag: v.partner ? t("profile.partnerVenues") : v.checked ? t("profile.publicPlaces") : t("booking.newPlace") }))}
            pickedPlace={pickedVenue}
            addPlaceHref={p.publicPlaces ? addPlaceHref : null}
            rate={p.hourlyRate}
            fees={paymentsMode() === "off" ? null : { service: SERVICE_FEE_ETB, transport: TRANSPORT_FEE_ETB }}
            labels={{
              step: t("step.step"), stepActivity: t("step.activity"), stepTime: t("step.time"), stepDuration: t("step.duration"), stepPlace: t("step.place"), stepConfirm: t("step.confirm"),
              whatToDo: t("step.whatToDo"), when: t("step.when"), noTimes: t("step.noTimes"), clockNote: t("step.clockNote"), howLong: t("step.howLong"),
              shorter: t("step.shorter"), longer: t("step.longer"), minMax: t("step.minMax"), where: t("step.where"), noPlaces: t("step.noPlaces"),
              addPlace: t("profile.addPlace"), check: t("step.check"), fees: t("step.fees"), total: t("step.total"),
              policyPilot: t("step.policyPilot"), policyPaid: t("step.policyPaid"), note: t("step.note"), platonic: t("rules.platonicAgree"),
              back: t("step.back"), next: t("step.next"), send: t("profile.send"),
            }}
          />
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">{t("profile.reviews")}</h2>
        {count === 0 ? <p className="muted">{t("profile.noReviews")}</p> : (
          <ul className="space-y-3">
            {reviews.map((r) => (
              <li key={r.id} className="card"><Stars value={r.stars} count={1} /> <span className="muted">{r.author.name}</span>{r.comment && <p>{r.comment}</p>}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
