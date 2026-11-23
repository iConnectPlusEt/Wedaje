// Building blocks of a companion's public profile: photo strip, header, facts and the "about" sections.
import { CATEGORIES, GOOD_TO_KNOW, isCategory, type CategoryKey } from "@/lib/constants";
import { WEEKDAYS, WEEKDAYS_AM } from "@/lib/availability";
import { formatEtb } from "@/lib/pricing";
import type { T } from "@/i18n";
import { reportGalleryPhotoAction } from "@/app/actions/profile";

type P = {
  headline: string; bio: string; occupation: string; areas: string; languages: string; hourlyRate: number; avatarHue: number;
  personality: string; interests: string; favoriteSpots: string; idealMeetup: string; goodToKnow: string; categories: string;
};

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

/** Swipeable photos, edge to edge on phones: the main photo first, then approved extra photos. Falls back to the initial. */
export function PhotoStrip({ name, hue, photos, t, reportBack }: { name: string; hue: number; photos: { src: string; galleryId?: string }[]; t: T; reportBack?: string }) {
  if (!photos.length) {
    return (
      <div aria-hidden="true" className="-mx-4 -mt-6 flex aspect-[4/3] items-center justify-center text-8xl font-semibold text-white sm:mx-0 sm:mt-0 sm:rounded-3xl"
        style={{ background: `linear-gradient(160deg, hsl(${hue} 45% 62%), hsl(${(hue + 40) % 360} 45% 45%))` }}>
        {name.slice(0, 1).toUpperCase()}
      </div>
    );
  }
  return (
    <div className="-mx-4 -mt-6 sm:mx-0 sm:mt-0" data-testid="photo-strip">
      <ul className="flex snap-x snap-mandatory overflow-x-auto sm:gap-2">
        {photos.map(({ src, galleryId }, i) => (
          <li key={src} className={`relative w-full shrink-0 snap-center ${photos.length > 1 ? "sm:w-[48%]" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- private, access-checked image */}
            <img src={src} alt={`${name}, photo ${i + 1} of ${photos.length}`} className="aspect-[4/3] w-full object-cover sm:aspect-[4/5] sm:rounded-3xl" />
            {galleryId && reportBack && (
              <form action={reportGalleryPhotoAction} className="absolute left-3 top-3">
                <input type="hidden" name="photoId" value={galleryId} />
                <input type="hidden" name="back" value={reportBack} />
                <button className="pill bg-black/45 text-white" aria-label={t("pp.reportPhoto")} data-testid="report-photo">⚑ {t("pp.report")}</button>
              </form>
            )}
            {photos.length > 1 && <span className="pill absolute bottom-3 right-3 bg-black/55 text-white">{i + 1} / {photos.length}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Phones: Message and Book stay at the bottom of the screen, above the tab bar. */
export function BookBar({ price, label, message }: { price: string; label: string; message: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-[60px] z-20 border-t border-line bg-white/95 px-4 py-2.5 backdrop-blur sm:hidden" data-testid="book-bar">
      <div className="flex items-center gap-2">
        <strong className="mr-auto text-sm">{price}</strong>
        {message}
        <a href="#book" className="btn btn-primary !min-h-11 !px-5">{label}</a>
      </div>
    </div>
  );
}

export function ProfileHeader({ name, age, p, badge, verified, perHour, lang = "en" }: { name: string; age: number | null; p: P; badge: React.ReactNode; verified: string; perHour: string; lang?: string }) {
  const area = list(p.areas)[0];
  return (
    <div className="space-y-1">
      <h1 className="flex flex-wrap items-center gap-2 text-[30px] font-extrabold leading-tight tracking-tight [overflow-wrap:normal]">
        <span>{name}{age ? `, ${age}` : ""}</span>{badge}
      </h1>
      <p className="text-[15px] text-muted" data-testid="profile-facts">
        <span className="text-brand">✓ {verified}</span>{area ? ` · ${area}` : ""} · <strong className="font-semibold text-ink">{formatEtb(p.hourlyRate, lang)}</strong>/{perHour}
      </p>
      {p.headline && <p className="pt-1 text-[17px]" data-testid="headline">{p.headline}</p>}
    </div>
  );
}

/** The four numbers people look at first. */
export function TrustStats({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="grid grid-cols-4 divide-x divide-line rounded-2xl bg-soft py-3 text-center" data-testid="trust-stats">
      {items.map((i) => (
        <div key={i.label} className="px-1">
          <dd className="text-sm font-bold [overflow-wrap:normal]">{i.value}</dd>
          <dt className="text-[11px] leading-tight text-muted">{i.label}</dt>
        </div>
      ))}
    </dl>
  );
}

export function WhatWeCanDo({ p, lang, t }: { p: P; lang: string; t: T }) {
  const cats = list(p.categories).filter(isCategory) as CategoryKey[];
  return (
    <section className="space-y-2" data-testid="what-we-can-do">
      <h2 className="text-xl font-bold">{t("pp.together")}</h2>
      <ul className="space-y-2">
        {cats.map((k) => (
          <li key={k} className="card flex items-center justify-between gap-3 !p-3">
            <span>
              <strong className="block"><span aria-hidden="true">{CATEGORIES[k].icon}</span> {lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</strong>
              <span className="text-sm muted">{lang === "am" ? CATEGORIES[k].detailAm : CATEGORIES[k].detail}</span>
            </span>
            <span className="shrink-0 text-right text-sm"><strong className="block">{formatEtb(p.hourlyRate * CATEGORIES[k].minHours, lang)}</strong><span className="muted">{CATEGORIES[k].minHours} {t("pp.min")}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** About, perfect meet-up, favourite spots, personality, interests, languages, good to know, free times. */
export function ProfileDetails({ p, lang, slots, t }: { p: P; lang: string; slots: { weekday: number; startMin: number; endMin: number }[]; t: T }) {
  const tags = list(p.goodToKnow).filter((k): k is keyof typeof GOOD_TO_KNOW => k in GOOD_TO_KNOW);
  const hhmm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
  const days = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ d, s: slots.filter((x) => x.weekday === d) }));
  const more = !!p.idealMeetup || list(p.personality).length > 0 || list(p.interests).length > 0 || list(p.favoriteSpots).length > 0 || tags.length > 0;
  return (
    <div className="space-y-6">
      <section className="space-y-1">
        <h2 className="text-xl font-bold">{t("pp.about")}</h2>
        <p className="whitespace-pre-line text-[17px] leading-relaxed" data-testid="bio">{p.bio}</p>
      </section>

      <div className="ios-group text-[15px]">
        <div className="flex justify-between gap-4 px-4 py-3"><span className="text-muted">{t("pp.languages")}</span><span className="text-right">{list(p.languages).join(", ")}</span></div>
        <div className="flex justify-between gap-4 px-4 py-3"><span className="text-muted">{t("pp.meetsIn")}</span><span className="text-right">{list(p.areas).join(", ")}</span></div>
      </div>

      {slots.length > 0 && (
        <section data-testid="free-times">
          <h2 className="mb-2 text-xl font-bold">{t("pp.free")}</h2>
          <ul className="ios-group text-[15px]">
            {days.map(({ d, s }) => (
              <li key={d} className="flex justify-between px-4 py-2.5">
                <span>{lang === "am" ? WEEKDAYS_AM[d] : WEEKDAYS[d]}</span>
                <span className={s.length ? "" : "text-muted"}>{s.length ? s.map((x) => `${hhmm(x.startMin)}–${hhmm(x.endMin)}`).join(", ") : t("pp.notFree")}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {more && (
        <details className="ios-group" data-testid="profile-more">
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-semibold">{t("pp.more")} <span aria-hidden="true" className="text-muted">›</span></summary>
          <div className="space-y-4 bg-white px-4 py-4">
            {p.idealMeetup && (
              <div data-testid="ideal-meetup"><h3 className="text-sm font-semibold text-muted">{t("pp.meetup")}</h3><p>“{p.idealMeetup}”</p></div>
            )}
            {list(p.personality).length > 0 && (
              <div><h3 className="text-sm font-semibold text-muted">{t("pp.personality")}</h3><p>{list(p.personality).join(" · ")}</p></div>
            )}
            {list(p.interests).length > 0 && (
              <div><h3 className="text-sm font-semibold text-muted">{t("pp.interests")}</h3><p>{list(p.interests).join(" · ")}</p></div>
            )}
            {list(p.favoriteSpots).length > 0 && (
              <div data-testid="favorite-spots"><h3 className="text-sm font-semibold text-muted">{t("pp.spots")}</h3><p>{list(p.favoriteSpots).map((x) => `📍 ${x}`).join("   ")}</p></div>
            )}
            {tags.length > 0 && (
              <div data-testid="good-to-know"><h3 className="text-sm font-semibold text-muted">{t("pp.good")}</h3>
                <ul>{tags.map((k) => <li key={k}>✓ {lang === "am" ? GOOD_TO_KNOW[k].labelAm : GOOD_TO_KNOW[k].label}</li>)}</ul>
              </div>
            )}
          </div>
        </details>
      )}
    </div>
  );
}
