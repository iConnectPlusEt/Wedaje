import Link from "next/link";
import { CompanionCard } from "@/components/CompanionCard";
import { getT } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { listCompanions } from "@/lib/companion-list";
import { CATEGORIES, CATEGORY_GROUPS, CATEGORY_KEYS } from "@/lib/constants";
import { cardPhoto } from "@/lib/photos";
import { formatEtb } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { t, lang } = await getT();
  const viewer = await getCurrentUser();
  const all = await listCompanions();
  const shown = all.slice(0, 12);
  // Activities people actually offer come first, so the first taps find someone.
  const topCategories = CATEGORY_KEYS.map((k) => ({ k, n: all.filter((c) => c.profile.categories.split(",").includes(k)).length }))
    .filter((c) => c.n > 0).sort((a, b) => b.n - a.n).slice(0, 6);
  // "What people book": concrete examples, each with the lowest price someone listed charges for it today.
  const EXAMPLES = [
    { k: "GUIDE", icon: "🏙️", text: t("ex.guide") },
    { k: "CONVERSATION", icon: "🗣️", text: t("ex.english") },
    { k: "EVENT", icon: "🎉", text: t("ex.event") },
    { k: "AIRPORT", icon: "✈️", text: t("ex.airport") },
    { k: "CLINIC", icon: "🏥", text: t("ex.clinic") },
    { k: "FOOD", icon: "🍲", text: t("ex.food") },
  ] as const;
  const examples = EXAMPLES.map((e) => {
    const offering = all.filter((c) => c.profile.categories.split(",").includes(e.k));
    const from = offering.length ? Math.min(...offering.map((c) => c.profile.hourlyRate)) : null;
    return { ...e, from, href: offering.length ? `/companions?category=${e.k}` : `/request?activity=${e.k}` };
  });
  const HOW = [["🔎", t("simple.how1"), t("simple.how1t")], ["☕", t("simple.how2"), t("simple.how2t")], ["🤝", t("simple.how3"), t("simple.how3t")]];
  const labels = { verified: t("browse.verified"), perHour: t("browse.perHour"), joined: t("card.joined"), today: t("card.today"), photos: t("card.photos") };
  const chip = "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-white px-4 py-2 text-sm font-medium hover:border-brand";

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <section className="space-y-3">
        {viewer ? (
          <>
            <p className="text-lg text-muted">{t("home2.hi").replace("{name}", viewer.name)}</p>
            <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{t("home2.who")}</h1>
          </>
        ) : (
          <>
            <span className="pill bg-brand-soft text-brand-dark">✓ {t("home2.trust")}</span>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">{t("simple.h1")}</h1>
            <p className="max-w-2xl text-lg text-muted">{t("simple.lead")}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link href="/companions" className="btn btn-primary" data-testid="hero-find">{t("simple.find")}</Link>
              <Link href="/earn" className="btn btn-ghost">{t("simple.earn")}</Link>
            </div>
          </>
        )}
      </section>

      <section className="space-y-3" data-testid="home-examples">
        <h2 className="text-xl font-bold">{t("ex.title")}</h2>
        <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
          {examples.map((e) => (
            <li key={e.k} className="w-[70%] shrink-0 snap-start sm:w-auto">
              <Link href={e.href} className="flex h-full flex-col gap-2 rounded-2xl border border-line bg-white p-4 shadow-sm hover:border-brand" data-testid={`example-${e.k}`}>
                <span className="text-3xl" aria-hidden="true">{e.icon}</span>
                <strong className="leading-snug">“{e.text}”</strong>
                <span className="mt-auto text-sm text-muted">
                  {lang === "am" ? CATEGORIES[e.k].labelAm : CATEGORIES[e.k].label} · {e.from != null
                    ? `${t("ex.from")} ${formatEtb(e.from, lang)} ${t("browse.perHour")}`
                    : `${t("ex.fromAbout")} ${formatEtb(400, lang)} ${t("browse.perHour")}`}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-sm" data-testid="is-isnt">
          <span className="text-brand">✓ {t("ex.is")}</span><br />
          <span className="text-danger">✗ {t("ex.isnt")}</span>
        </p>
      </section>

      {/* A made-up example (clearly labelled), following one booking from search to payment. */}
      <section className="space-y-3 rounded-3xl bg-soft p-4 sm:p-6" data-testid="home-story">
        <div className="flex flex-wrap items-center gap-2">
          <span className="pill bg-white text-muted">{t("story.badge")}</span>
          <h2 className="text-xl font-bold">{t("story.title")}</h2>
        </div>
        <p className="text-sm text-muted">{t("story.intro")}</p>
        <ol className="relative space-y-4 border-l-2 border-brand/30 pl-5">
          {(["1", "2", "3", "4", "5", "6"] as const).map((n) => (
            <li key={n} className="relative">
              <span aria-hidden="true" className="absolute -left-[29px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand ring-4 ring-soft" />
              <p className="text-xs font-semibold uppercase tracking-wide text-brand">{t(`story.when${n}`)}</p>
              <p>{t(`story.step${n}`)}</p>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white p-3 text-center text-sm" data-testid="story-money">
          <div><strong className="block text-base">{formatEtb(1500, lang)}</strong><span className="text-muted">{t("story.paid")}</span></div>
          <div><strong className="block text-base">{formatEtb(1350, lang)}</strong><span className="text-muted">{t("story.kept")}</span></div>
          <div><strong className="block text-base">{formatEtb(150, lang)}</strong><span className="text-muted">{t("story.fee")}</span></div>
        </div>
        <Link href="/companions?category=GUIDE" className="btn btn-primary w-full sm:w-auto">{t("story.cta")}</Link>
      </section>

      <section className="space-y-3" data-testid="home-search">
        <form action="/companions" method="get" className="relative" role="search">
          <svg className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input name="q" type="search" placeholder={t("simple.searchPh")} aria-label={t("search.go")}
            className="w-full !min-h-14 !rounded-full !border-line !bg-soft !pl-12 !pr-28 shadow-inner" />
          <button className="btn btn-primary absolute right-1.5 top-1/2 !min-h-11 -translate-y-1/2 !px-5">{t("search.go")}</button>
        </form>
        <nav aria-label="Activity groups" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-testid="home-groups">
          {CATEGORY_GROUPS.map((g) => (
            <Link key={g.key} href={`/companions?group=${g.key}`} className={chip} data-testid={`group-${g.key}`}>
              <span aria-hidden="true">{g.icon}</span> {lang === "am" ? g.labelAm : g.label}
            </Link>
          ))}
          <Link href="/experiences" className={chip}>{t("home2.allActivities")} →</Link>
        </nav>
      </section>

      <section className="space-y-4" data-testid="home-companions">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-bold">{t("home2.companions")}</h2>
          {all.length > 0 && <Link href="/companions" className="text-sm font-semibold text-brand">{t("simple.seeAll")}{all.length >= 3 ? ` (${all.length})` : ""}</Link>}
        </div>
        {shown.length === 0 ? (
          <div className="card space-y-2" data-testid="no-companions">
            <p className="muted">{t("simple.empty")}</p>
            <Link href="/request" className="btn btn-primary" data-testid="concierge-link">{t("cc.cta")}</Link>
          </div>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((c) => <li key={c.user.id}><CompanionCard c={c} photo={cardPhoto(viewer, c.user)} lang={lang} labels={labels} /></li>)}
          </ul>
        )}
        {all.length > shown.length && <Link href="/companions" className="btn btn-ghost w-full">{t("simple.search")}</Link>}
      </section>

      <section className="space-y-3" data-testid="home-categories">
        <div className="flex items-baseline justify-between">
          <h2 className="text-2xl font-bold">{t("simple.categories")}</h2>
          <Link href="/experiences" className="text-sm font-semibold text-brand">{t("simple.moreActivities")}</Link>
        </div>
        {topCategories.length === 0 && <p className="text-sm muted">{t("simple.noActivities")} <Link href="/request" className="font-semibold text-brand underline">{t("cc.cta")}</Link></p>}
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {topCategories.map(({ k, n }) => (
            <li key={k}>
              <Link href={`/companions?category=${k}`} className="flex h-full flex-col items-center gap-1 rounded-2xl bg-soft p-3 text-center hover:bg-brand-soft" data-testid={`home-cat-${k}`}>
                <span className="text-3xl" aria-hidden="true">{CATEGORIES[k].icon}</span>
                <span className="text-xs font-semibold leading-tight">{lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</span>
                {n >= 3 && <span className="text-[11px] font-semibold text-brand">{n}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-bold">{t("home.howTitle")}</h2>
        <ol className="grid gap-3 sm:grid-cols-3" data-testid="how-it-works">
          {HOW.map(([icon, title, text], i) => (
            <li key={title} className="flex items-start gap-3 sm:block sm:space-y-2">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-2xl" aria-hidden="true">{icon}</span>
              <span><strong className="block">{i + 1}. {title}</strong><span className="text-sm text-muted">{text}</span></span>
            </li>
          ))}
        </ol>
      </section>

      {viewer?.role !== "COMPANION" && (
        <Link href="/earn" className="flex items-center justify-between gap-3 rounded-3xl bg-brand p-5 text-white" data-testid="home-earn">
          <span>
            <strong className="block text-lg">{t("home2.earnTitle")}</strong>
            <span className="text-sm text-white/85">{t("home2.earnText")}</span>
          </span>
          <span className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-semibold text-brand">{t("home2.earnCta")}</span>
        </Link>
      )}

      <p className="text-sm text-muted">
        {t("simple.platonic")} <Link href="/verification" className="underline">{t("simple.safe")}</Link>
      </p>
    </div>
  );
}
