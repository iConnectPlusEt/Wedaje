import Link from "next/link";
import { notFound } from "next/navigation";
import { requestBookingAction } from "@/app/actions/booking";
import { toggleFavoriteAction } from "@/app/actions/profile";
import { startConversationAction } from "@/app/actions/messages";
import { responseRate } from "@/lib/trust";
import { BookingStepper } from "@/components/BookingStepper";
import { ethiopianTime, hoursAvailableFrom, openStarts } from "@/lib/availability";
import { SERVICE_FEE_ETB, TRANSPORT_FEE_ETB } from "@/lib/pricing";
import { isReviewPublic } from "@/lib/trust";
import { Stars } from "@/components/Stars";
import { getT } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { AREAS, CATEGORIES, ageFrom, ageOn, isCategory } from "@/lib/constants";
import { paymentsMode } from "@/lib/config";
import { canSeePhoto, photoUrl } from "@/lib/photos";
import { BookBar, PhotoStrip, ProfileDetails, ProfileHeader, WhatWeCanDo } from "@/components/ProfileParts";
import { db } from "@/lib/db";
import { formatEtb, priceFor } from "@/lib/pricing";
import { BlockButton } from "@/components/BlockButton";
import { isBlockedBetween } from "@/lib/blocks";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await db.user.findUnique({ where: { id }, select: { name: true, role: true, profile: { select: { headline: true, areas: true } } } });
  if (!u || u.role !== "COMPANION") return {};
  const area = u.profile?.areas.split(",")[0];
  return {
    title: `${u.name}${area ? ` in ${area}` : ""}`,
    description: u.profile?.headline || `Meet ${u.name}, an ID-verified companion on Wedaj. Always platonic, always in a public place.`,
  };
}

export default async function CompanionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ venue?: string; booking?: string; category?: string; startAt?: string; hours?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { venue: pickedVenue } = sp;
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
  if (me && me.id !== u.id && (await isBlockedBetween(me.id, u.id))) notFound();
  const p = u.profile;
  // Partner venues always; public places people added on the map only if this companion accepts them.
  const venues = await db.venue.findMany({
    where: { safeVenue: true, ...(p.publicPlaces ? {} : { partner: true }) },
    orderBy: [{ partner: "desc" }, { createdAt: "desc" }],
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
      ethiopian: ethiopianTime(o.startAt),
      // The companion's own limits: longest meeting, and "daytime only" (end by 6 pm).
      maxHours: Math.min(
        hoursAvailableFrom(p.slots, o.startAt),
        p.maxHours ?? 99,
        p.daytimeOnly ? Math.floor((18 * 60 - (Number(o.value.slice(11, 13)) * 60 + Number(o.value.slice(14, 16)))) / 60) : 99,
      ),
    }))
    .filter((o) => o.maxHours >= 1);
  const categories = p.categories.split(",").filter(isCategory);
  const draftCategory = categories.find((c) => c === sp.category);
  const draftStart = starts.find((o) => o.value === sp.startAt)?.value;
  const continueDraft = sp.booking === "1" && !!draftCategory && !!draftStart;
  const requestedHours = Number(sp.hours);
  const draftHours = Number.isInteger(requestedHours) && requestedHours > 0 ? requestedHours : undefined;
  const gallery = await db.galleryPhoto.findMany({ where: { userId: u.id, status: "APPROVED" }, orderBy: { createdAt: "asc" } });
  const mainPhoto = photoUrl(me, u);
  const photos = [
    ...(mainPhoto ? [{ src: mainPhoto }] : []),
    ...gallery.filter((g) => canSeePhoto(me, { id: u.id, role: u.role, photo: g.name })).map((g) => ({ src: `/api/gallery/${g.id}`, galleryId: g.id })),
  ];
  const age = u.birthDate ? ageOn(u.birthDate, now) : ageFrom(p.birthYear, now);
  const newBadge = completedCount === 0 ? <span className="pill bg-brand-soft text-brand-dark">{t("trust.new")}</span> : null;
  const header = <ProfileHeader name={u.name} age={age} p={p} badge={newBadge} verified={t("pp.idOk")} />;
  const signupHref = `/signup?next=${encodeURIComponent(`/companions/${u.id}`)}`;

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-40 sm:pb-0">
      <PhotoStrip name={u.name} hue={p.avatarHue} photos={photos} t={t} reportBack={me && me.id !== u.id ? `/companions/${u.id}` : undefined} />
      <div className="flex items-start justify-between gap-3">
        {header}
        {me && (
          <form action={toggleFavoriteAction} className="shrink-0">
            <input type="hidden" name="companionId" value={u.id} />
            <button className="btn btn-ghost !min-h-0 !px-3 !py-1.5 text-sm" data-testid="favorite" data-analytics-event="favorite_toggle">{isFav ? t("pp.saved") : t("pp.save")}</button>
          </form>
        )}
      </div>
      {(count > 0 || completedCount > 0) && (
        <p className="-mt-4 text-[15px] text-muted" data-testid="trust-line">
          {count > 0 ? `★ ${avg!.toFixed(1)} (${count})` : ""}{count > 0 && completedCount > 0 ? " · " : ""}{completedCount > 0 ? `${completedCount} ${t("pp.meetings").toLowerCase()}` : ""}{rate != null ? ` · ${rate}% ${t("pp.response").toLowerCase()}` : ""}
        </p>
      )}
      <p className="text-base font-semibold" data-testid="profile-rate-summary">
        {p.hourlyRate > 0 ? `${formatEtb(p.hourlyRate, lang)} / ${t("tile.hr")}` : t("price.pwyw")}
      </p>
      <div className="hidden gap-2 sm:flex">
        {me ? (
          <form action={startConversationAction} className="flex-1 space-y-2">
            <input type="hidden" name="companionId" value={u.id} />
            <label className="flex items-start gap-2 text-xs text-muted"><input type="checkbox" name="platonic" required className="mt-0.5" /><span>Wedaj is strictly platonic, not dating. No romantic or sexual requests. Violations mean a permanent ban.</span></label>
            <button className="btn btn-secondary w-full" data-testid="message-btn" data-analytics-event="message_companion">{t("msg.button")} {u.name}</button>
          </form>
        ) : (
          <Link href={signupHref} className="btn btn-secondary flex-1" data-testid="message-btn" data-analytics-event="message_companion">{t("msg.button")} {u.name}</Link>
        )}
        <a href="#book" className="btn btn-primary flex-1" data-analytics-event="companion_book">{t("pp.book")} {u.name}</a>
      </div>
      <BookBar label={t("pp.book")} rate={p.hourlyRate} lang={lang} perHour={t("tile.hr")}
        message={
          me ? (
            <form action={startConversationAction} className="space-y-2">
              <input type="hidden" name="companionId" value={u.id} />
              <label className="flex max-w-64 items-start gap-2 text-left text-[11px] leading-4 text-muted"><input type="checkbox" name="platonic" required className="mt-0.5" /><span>Strictly platonic. No dating or sexual requests. Violations mean a permanent ban.</span></label>
              <button className="btn btn-secondary !min-h-11 !px-4" data-testid="message-btn-phone" data-analytics-event="message_companion_mobile">{t("msg.button")}</button>
            </form>
          ) : <Link href={signupHref} className="btn btn-secondary !min-h-11 !px-4" data-testid="message-btn-phone" data-analytics-event="message_companion_mobile">{t("msg.button")}</Link>
        } />
      <WhatWeCanDo p={p} lang={lang} t={t} />
      <ProfileDetails p={p} lang={lang} slots={p.slots} t={t} />

      {/* Keep the rate easy to find before visitors start the booking flow. */}
      <section className="space-y-2" data-testid="price-section">
        <h2 className="text-xl font-bold">{t("price.title")}</h2>
        <ul className="ios-group text-[15px]">
          <li className="flex justify-between gap-4 px-4 py-3"><span>{t("price.main")}</span><strong>{formatEtb(p.hourlyRate, lang)}/{t("tile.hr")}</strong></li>
          {categories.filter((c) => priceFor(p, c) !== p.hourlyRate).map((c) => (
            <li key={c} className="flex justify-between gap-4 px-4 py-3" data-testid={`price-row-${c}`}>
              <span>{lang === "am" ? CATEGORIES[c].labelAm : CATEGORIES[c].label}</span>
              <strong>{priceFor(p, c) === 0 ? t("price.pwyw") : `${formatEtb(priceFor(p, c), lang)}/${t("tile.hr")}`}</strong>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">{t("price.note")}</p>
      </section>

      <section id="book" className="scroll-mt-4">
        <h2 className="mb-3 text-xl font-bold">{t("profile.book")}</h2>
        <BookingStepper
            action={requestBookingAction}
            companionId={u.id}
            companionName={u.name}
            lang={lang}
            activities={categories.map((c) => ({ key: c, label: lang === "am" ? CATEGORIES[c].labelAm : CATEGORIES[c].label, detail: lang === "am" ? CATEGORIES[c].detailAm : CATEGORIES[c].detail, minHours: CATEGORIES[c].minHours, rate: priceFor(p, c) }))}
            starts={starts}
            areas={[...p.areas.split(",").filter(Boolean), ...AREAS.filter((a) => !p.areas.split(",").includes(a))]}
            places={[...partnerVenues, ...publicPlaces].slice(0, 10).map((v) => ({ id: v.id, name: `${v.name} (${v.area})`, partner: v.partner, tag: v.partner ? t("profile.partnerVenues") : v.checked ? t("profile.publicPlaces") : t("booking.newPlace"), lat: v.lat, lng: v.lng }))}
            pickedPlace={pickedVenue}
            addPlaceHref={p.publicPlaces ? addPlaceHref : null}
            rate={p.hourlyRate}
            fees={paymentsMode() === "off" ? null : { service: SERVICE_FEE_ETB, transport: TRANSPORT_FEE_ETB }}
            previewMode={!me || me.verificationStatus !== "APPROVED"}
            continueTo={me ? "verify" : "signup"}
            loginHref={!me ? `/login?next=${encodeURIComponent(`/companions/${u.id}?booking=1&category=${draftCategory ?? ""}&startAt=${draftStart ?? ""}&hours=${draftHours ?? "1"}#book`)}` : undefined}
            initial={{ category: draftCategory, startAt: draftStart, hours: draftHours, continueDraft }}
            labels={{
              step: t("step.step"), stepActivity: t("step.activity"), stepTime: t("step.time"), stepDuration: t("step.duration"), stepPlace: t("step.place"), stepConfirm: t("step.confirm"),
              whatToDo: t("step.whatToDo"), activityHelp: t("step.activityHelp"), when: t("step.when"), noTimes: t("step.noTimes"), clockNote: t("step.clockNote"), howLong: t("step.howLong"),
              shorter: t("step.shorter"), longer: t("step.longer"), minMax: t("step.minMax"), where: t("step.where"), noPlaces: t("step.noPlaces"),
              addPlace: t("profile.addPlace"), placeHelp: t("place.help"), placeName: t("place.name"), placeArea: t("place.area"),
              placeMap: t("place.map"), orPick: t("place.orPick"), publicOnly: t("place.publicOnly"), searchGoogleMaps: t("place.searchGoogleMaps"), googleMapsHelp: t("place.googleMapsHelp"),
              chooseOnMap: t("place.chooseOnMap"), mapHelp: t("place.mapHelp"), mapSearch: t("place.mapSearch"), searchButton: t("place.mapSearchButton"),
              mapNoResults: t("place.mapNoResults"), mapTapHint: t("place.mapTapHint"), mapPicked: t("place.mapPicked"), useMapLink: t("place.useMapLink"),
              badMapsLink: t("place.badMapsLink"), myLocation: t("place.myLocation"),
              check: t("step.check"), fees: t("step.fees"), total: t("step.total"),
              policyPilot: t("step.policyPilot"), policyPaid: t("step.policyPaid"), note: t("step.note"), platonic: t("rules.platonicAgree"),
              back: t("step.back"), next: t("step.next"), send: t("profile.send"), pwyw: t("price.pwyw"),
              forSomeone: t("guest.forSomeone"), forSomeoneHelp: t("guest.forSomeoneHelp"), guestName: t("guest.name"), guestPhone: t("guest.phone"), guestAgree: t("guest.agree"),
              previewPlace: t("step.previewPlace"), continueSignup: t("step.continueSignup"), continueVerify: t("step.continueVerify"),
              previewSignupNote: t("step.previewSignupNote"), previewVerifyNote: t("step.previewVerifyNote"), loginLabel: t("lock.login"),
            }}
          />
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">{t("profile.reviews")}</h2>
        {count === 0 ? <p className="muted">{t(completedCount === 0 ? "profile.noReviewsNew" : "profile.noReviewsPending")}</p> : (
          <ul className="space-y-3">
            {reviews.map((r) => (
              <li key={r.id} className="card"><Stars value={r.stars} count={1} /> <span className="muted">{r.author.name}</span>{r.comment && <p>{r.comment}</p>}</li>
            ))}
          </ul>
        )}
      </section>
      {me && me.id !== u.id && <BlockButton otherId={u.id} name={u.name.split(" ")[0]} back="/companions" />}
    </div>
  );
}
