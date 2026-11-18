import Link from "next/link";
import { CompanionCard } from "@/components/CompanionCard";
import { getT } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { listCompanions } from "@/lib/companion-list";
import { AREAS, CATEGORIES, CATEGORY_KEYS } from "@/lib/constants";
import { photoUrl } from "@/lib/photos";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { t, lang } = await getT();
  const viewer = await getCurrentUser();
  const all = await listCompanions();
  const today = all.filter((c) => c.today).slice(0, 3);
  const counts = new Map(CATEGORY_KEYS.map((k) => [k, all.filter((c) => c.profile.categories.split(",").includes(k)).length]));
  const popular = [...CATEGORY_KEYS].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0)).slice(0, 4);
  const labels = { verified: t("browse.verified"), perHour: t("browse.perHour"), isNew: t("trust.new"), today: t("card.today") };

  return (
    <div className="mx-auto max-w-2xl space-y-7">
      <section className="space-y-2">
        <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{t("home.headline")}</h1>
        <p className="muted">{t("home.headlineAm")}</p>
        <p className="text-lg">{t("home.subtitle")}</p>
      </section>

      <form action="/companions" method="get" className="card grid grid-cols-2 gap-3" data-testid="home-search">
        <label className="flex flex-col gap-1 text-sm muted">{t("home.what")}
          <select name="category" defaultValue="">
            <option value="">{t("browse.allServices")}</option>
            {CATEGORY_KEYS.map((k) => <option key={k} value={k}>{lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm muted">{t("home.where")}
          <select name="area" defaultValue="">
            <option value="">{t("home.anyArea")}</option>
            {AREAS.map((a) => <option key={a}>{a}</option>)}
          </select>
        </label>
        <label className="col-span-2 flex items-center gap-2 text-sm">
          <input type="checkbox" name="today" value="1" className="h-5 w-5" /> {t("home.todayOnly")}
        </label>
        <button className="btn btn-primary col-span-2">{t("home.find")}</button>
      </form>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-bold">{t("home.availableToday")}</h2>
          <Link href="/companions?today=1" className="text-sm underline">{t("home.seeAll")}</Link>
        </div>
        {today.length === 0 ? (
          <p className="muted" data-testid="none-today">{t("home.noneToday")} <Link href="/companions" className="underline">{t("home.seeAll")}</Link></p>
        ) : (
          <ul className="space-y-3">
            {today.map((c) => <li key={c.user.id}><CompanionCard c={c} photo={photoUrl(viewer, c.user)} lang={lang} labels={labels} /></li>)}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t("home.popular")}</h2>
        <div className="grid grid-cols-2 gap-3">
          {popular.map((k) => (
            <Link key={k} href={`/companions?category=${k}`} className="card block space-y-1 hover:border-brand">
              <strong className="block">{lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</strong>
              <span className="text-sm muted">{lang === "am" ? CATEGORIES[k].detailAm : CATEGORIES[k].detail}</span>
            </Link>
          ))}
        </div>
      </section>

      <p className="flex items-center gap-2 text-sm muted">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1f6f4a" strokeWidth="2" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" /><path d="M8.5 12l2.5 2.5L16 9.5" /></svg>
        <span>{t("home.trust")} <Link href="/verification" className="underline">{t("home.howVerify")}</Link></span>
      </p>
      <p className="text-sm muted">{t("home.never")}</p>
    </div>
  );
}
