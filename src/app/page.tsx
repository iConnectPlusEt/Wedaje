import Link from "next/link";
import { CompanionCard } from "@/components/CompanionCard";
import { getT } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { listCompanions } from "@/lib/companion-list";
import { photoUrl } from "@/lib/photos";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/constants";

export const dynamic = "force-dynamic";


export default async function Home() {
  const { t, lang } = await getT();
  const viewer = await getCurrentUser();
  const all = await listCompanions();
  const shown = all.slice(0, 12);
  // Categories people actually offer come first, so the first taps find someone.
  const topCategories = CATEGORY_KEYS.map((k) => ({ k, n: all.filter((c) => c.profile.categories.split(",").includes(k)).length }))
    .sort((a, b) => b.n - a.n).slice(0, 6);
  const HOW = [["1", t("simple.how1"), t("simple.how1t")], ["2", t("simple.how2"), t("simple.how2t")], ["3", t("simple.how3"), t("simple.how3t")]];
  const labels = { verified: t("browse.verified"), perHour: t("browse.perHour"), isNew: t("trust.new"), today: t("card.today"), photos: t("card.photos") };

  return (
    <div className="mx-auto max-w-2xl space-y-7">
      <section className="space-y-3">
        <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{t("simple.h1")}</h1>
        <p className="text-lg">{t("simple.lead")}</p>
        {!viewer && (
          <div className="flex flex-wrap gap-2">
            <Link href="/signup" className="btn btn-primary">{t("simple.signup")}</Link>
            <Link href="/signup?as=companion" className="btn btn-ghost">{t("simple.earn")}</Link>
          </div>
        )}
      </section>

      <ol className="grid gap-2 sm:grid-cols-3" data-testid="how-it-works">
        {HOW.map(([n, title, text]) => (
          <li key={n} className="card flex items-start gap-3 sm:block sm:space-y-1">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand font-bold text-white">{n}</span>
            <span><strong className="block">{title}</strong><span className="text-sm muted">{text}</span></span>
          </li>
        ))}
      </ol>

      <section className="space-y-3" data-testid="home-search">
        <form action="/companions" method="get" className="flex gap-2" role="search">
          <input name="q" type="search" placeholder={t("simple.searchPh")} aria-label={t("search.go")}
            className="min-h-12 w-full flex-1 rounded-full border border-line bg-white px-4" />
          <button className="btn btn-primary !px-5">{t("search.go")}</button>
        </form>
      </section>

      <section className="space-y-3" data-testid="home-categories">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-bold">{t("simple.categories")}</h2>
          <Link href="/experiences" className="text-sm underline">{t("simple.allCategories")} ({CATEGORY_KEYS.length})</Link>
        </div>
        <ul className="grid grid-cols-3 gap-2">
          {topCategories.map(({ k, n }) => (
            <li key={k}>
              <Link href={`/companions?category=${k}`} className="card flex h-full flex-col items-center gap-1 !p-2 text-center hover:border-brand" data-testid={`home-cat-${k}`}>
                <span className="text-2xl" aria-hidden="true">{CATEGORIES[k].icon}</span>
                <span className="text-xs font-semibold leading-tight">{lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</span>
                {n > 0 && <span className="text-[11px] text-brand">{n}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3" data-testid="home-companions">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-bold">{t("simple.companions")}</h2>
          {all.length > shown.length && <Link href="/companions" className="text-sm underline">{t("simple.seeAll")} ({all.length})</Link>}
        </div>
        {shown.length === 0 ? (
          <p className="card muted" data-testid="no-companions">{t("simple.empty")}</p>
        ) : (
          <ul className="space-y-3">
            {shown.map((c) => <li key={c.user.id}><CompanionCard c={c} photo={photoUrl(viewer, c.user)} lang={lang} labels={labels} /></li>)}
          </ul>
        )}
        {all.length > 0 && <Link href="/companions" className="btn btn-ghost w-full">{t("simple.search")}</Link>}
      </section>

      <p className="text-sm muted">
        {t("simple.platonic")} <Link href="/verification" className="underline">{t("simple.safe")}</Link>
      </p>
    </div>
  );
}
