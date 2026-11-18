import Link from "next/link";
import { notFound } from "next/navigation";
import { requestBookingAction } from "@/app/actions/booking";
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
    include: { profile: true, reviewsReceived: { orderBy: { createdAt: "desc" }, take: 10, include: { author: { select: { name: true } } } } },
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
  const count = u.reviewsReceived.length;
  const avg = count ? u.reviewsReceived.reduce((s, r) => s + r.stars, 0) / count : null;
  const categories = p.categories.split(",").filter(isCategory);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Avatar name={u.name} hue={p.avatarHue} size={112} blurred src={photoUrl(me, u)} />
        <div>
          <h1 className="text-3xl font-bold">{u.name}</h1>
          <Stars value={avg} count={count} />
          <p className="text-brand">✓ {t("browse.verified")}</p>
        </div>
      </div>
      {!me || me.verificationStatus !== "APPROVED" ? (
        <p className="muted text-sm">{t("profile.photoBlurred")}</p>
      ) : !u.photo ? (
        <p className="muted text-sm">{t("profile.noPhotoYet")}</p>
      ) : null}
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
          <form action={requestBookingAction} className="card">
            <input type="hidden" name="companionId" value={u.id} />
            <div className="field">
              <label className="label" htmlFor="category">{t("profile.service")}</label>
              <select id="category" name="category" required>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {lang === "am" ? CATEGORIES[c].labelAm : CATEGORIES[c].label} (min {CATEGORIES[c].minHours} h)
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="venueId">{t("profile.venue")}</label>
              <select id="venueId" name="venueId" required defaultValue={venues.some((v) => v.id === pickedVenue) ? pickedVenue : undefined}>
                {partnerVenues.length > 0 && (
                  <optgroup label={t("profile.partnerVenues")}>
                    {partnerVenues.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.area})</option>)}
                  </optgroup>
                )}
                {publicPlaces.length > 0 && (
                  <optgroup label={t("profile.publicPlaces")}>
                    {publicPlaces.map((v) => <option key={v.id} value={v.id}>{v.name} ({v.area})</option>)}
                  </optgroup>
                )}
              </select>
              {p.publicPlaces ? (
                <Link href={addPlaceHref} className="mt-2 inline-block text-sm underline" data-testid="add-place">＋ {t("profile.addPlace")}</Link>
              ) : (
                <p className="mt-2 text-sm muted">{t("profile.partnerOnly")}</p>
              )}
            </div>
            <div className="field">
              <label className="label" htmlFor="startAt">{t("profile.start")}</label>
              <input id="startAt" name="startAt" type="datetime-local" required />
            </div>
            <div className="field">
              <label className="label" htmlFor="hours">{t("profile.hours")}</label>
              <input id="hours" name="hours" type="number" min={1} max={8} defaultValue={2} required />
            </div>
            <div className="field">
              <label className="label" htmlFor="note">{t("profile.note")}</label>
              <textarea id="note" name="note" maxLength={500} />
            </div>
            <p className="mb-3 text-sm muted">
              {paymentsMode() === "off"
                ? <>Rate = hours × {formatEtb(p.hourlyRate)}, paid directly to your companion at the meeting. Wedaj charges no fee during the pilot. </>
                : <>Price = hours × {formatEtb(p.hourlyRate)} + 50 ETB service fee + 200 ETB transport. </>}
              Meetings end by 9 pm, at a Safe Venue.
            </p>
            <label className="mb-3 flex items-start gap-2 text-sm" data-testid="platonic-agree">
              <input type="checkbox" name="platonic" required className="mt-1 h-5 w-5" />
              <span>{t("rules.platonicAgree")}</span>
            </label>
            <button className="btn btn-primary w-full">{t("profile.send")}</button>
          </form>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">{t("profile.reviews")}</h2>
        {count === 0 ? <p className="muted">{t("profile.noReviews")}</p> : (
          <ul className="space-y-3">
            {u.reviewsReceived.map((r) => (
              <li key={r.id} className="card"><Stars value={r.stars} count={1} /> <span className="muted">{r.author.name}</span>{r.comment && <p>{r.comment}</p>}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
