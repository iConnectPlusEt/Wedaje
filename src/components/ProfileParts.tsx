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
const Chip = ({ children }: { children: React.ReactNode }) => <span className="rounded-full border border-line bg-white px-3 py-1 text-sm">{children}</span>;

/** Swipeable photos, edge to edge on phones: the main photo first, then approved extra photos. Falls back to the initial. */
export function PhotoStrip({ name, hue, photos, t, reportBack }: { name: string; hue: number; photos: { src: string; galleryId?: string }[]; t: T; reportBack?: string }) {
  if (!photos.length) {
    return (
      <div aria-hidden="true" className="-mx-4 -mt-6 flex aspect-[4/3] items-center justify-center text-8xl font-extrabold text-white/90 sm:mx-0 sm:mt-0 sm:rounded-3xl"
        style={{ background: `linear-gradient(135deg, #0f766e, hsl(${hue} 55% 45%))` }}>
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
            <img src={src} alt={`${name}, photo ${i + 1} of ${photos.length}`} className="aspect-[4/5] w-full object-cover sm:rounded-3xl" />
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
      {photos.length > 1 && <p className="px-4 pt-2 text-xs text-muted sm:px-0">{t("pp.swipe")}</p>}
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
  return (
    <div className="space-y-1">
      <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold [overflow-wrap:normal] sm:text-3xl">
        <span>{name}{age ? `, ${age}` : ""}</span>{badge}
      </h1>
      {p.headline && <p className="text-lg" data-testid="headline">{p.headline}</p>}
      <p className="text-sm text-brand">✓ {verified}</p>
      <p className="text-sm muted">{[p.occupation, list(p.areas).join(", ")].filter(Boolean).join(" · ")}</p>
      <p className="font-bold">{formatEtb(p.hourlyRate, lang)} <span className="font-normal muted">/ {perHour}</span></p>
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
  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h2 className="text-xl font-bold">{t("pp.about")}</h2>
        <p className="whitespace-pre-line text-lg" data-testid="bio">{p.bio}</p>
      </section>

      {p.idealMeetup && (
        <section className="rounded-3xl bg-brand-soft p-4" data-testid="ideal-meetup">
          <h2 className="mb-1 font-bold text-brand-dark">{t("pp.meetup")}</h2>
          <p>“{p.idealMeetup}”</p>
        </section>
      )}

      <section className="card space-y-3">
        {list(p.personality).length > 0 && (
          <div><h3 className="mb-1 text-sm font-bold muted">{t("pp.personality")}</h3><div className="flex flex-wrap gap-2">{list(p.personality).map((x) => <Chip key={x}>{x}</Chip>)}</div></div>
        )}
        {list(p.interests).length > 0 && (
          <div><h3 className="mb-1 text-sm font-bold muted">{t("pp.interests")}</h3><div className="flex flex-wrap gap-2">{list(p.interests).map((x) => <Chip key={x}>{x}</Chip>)}</div></div>
        )}
        {list(p.favoriteSpots).length > 0 && (
          <div data-testid="favorite-spots"><h3 className="mb-1 text-sm font-bold muted">{t("pp.spots")}</h3><div className="flex flex-wrap gap-2">{list(p.favoriteSpots).map((x) => <Chip key={x}>📍 {x}</Chip>)}</div></div>
        )}
        <div><h3 className="mb-1 text-sm font-bold muted">{t("pp.languages")}</h3><div className="flex flex-wrap gap-2">{list(p.languages).map((x) => <Chip key={x}>{x}</Chip>)}</div></div>
        <div><h3 className="mb-1 text-sm font-bold muted">{t("pp.meetsIn")}</h3><div className="flex flex-wrap gap-2">{list(p.areas).map((x) => <Chip key={x}>{x}</Chip>)}</div></div>
      </section>

      {tags.length > 0 && (
        <section data-testid="good-to-know">
          <h2 className="mb-2 text-xl font-bold">{t("pp.good")}</h2>
          <ul className="grid gap-1 sm:grid-cols-2">{tags.map((k) => <li key={k}>✓ {lang === "am" ? GOOD_TO_KNOW[k].labelAm : GOOD_TO_KNOW[k].label}</li>)}</ul>
        </section>
      )}

      {slots.length > 0 && (
        <section data-testid="free-times">
          <h2 className="mb-2 text-xl font-bold">{t("pp.free")}</h2>
          <ul className="card divide-y divide-line !py-1">
            {days.map(({ d, s }) => (
              <li key={d} className="flex justify-between py-2 text-sm">
                <span>{lang === "am" ? WEEKDAYS_AM[d] : WEEKDAYS[d]}</span>
                <span className={s.length ? "font-semibold" : "muted"}>{s.length ? s.map((x) => `${hhmm(x.startMin)}–${hhmm(x.endMin)}`).join(", ") : t("pp.notFree")}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs muted">{t("pp.freeNote")}</p>
        </section>
      )}
    </div>
  );
}
