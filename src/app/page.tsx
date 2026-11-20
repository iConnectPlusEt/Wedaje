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
  const HOW = [["1", t("simple.how1"), t("simple.how1t")], ["2", t("simple.how2"), t("simple.how2t")], ["3", t("simple.how3"), t("simple.how3t")]];
  const labels = { verified: t("browse.verified"), perHour: t("browse.perHour"), isNew: t("trust.new"), today: t("card.today") };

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
          <input name="q" type="search" placeholder="Search: museum, football, Bole…" aria-label="Search companions"
            className="min-h-12 w-full flex-1 rounded-full border border-line bg-white px-4" />
          <button className="btn btn-primary !px-5">Search</button>
        </form>
        <nav aria-label="Activities" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {CATEGORY_KEYS.map((k) => (
            <Link key={k} href={`/companions?category=${k}`} className="shrink-0 whitespace-nowrap rounded-full border-2 border-line bg-white px-4 py-2 text-sm">
              {lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}
            </Link>
          ))}
        </nav>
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
