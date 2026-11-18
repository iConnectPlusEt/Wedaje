import Link from "next/link";
import { CompanionCard } from "@/components/CompanionCard";
import { getT } from "@/i18n";
import { AREAS, CATEGORIES, CATEGORY_KEYS, LANGUAGES } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth";
import { listCompanions } from "@/lib/companion-list";
import { photoUrl } from "@/lib/photos";

export const dynamic = "force-dynamic";

type SP = { category?: string; area?: string; language?: string; maxPrice?: string; women?: string; today?: string };

export default async function CompanionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { t, lang } = await getT();
  const viewer = await getCurrentUser();
  const list = await listCompanions({
    category: sp.category, area: sp.area, language: sp.language,
    maxPrice: Number(sp.maxPrice) || undefined, women: sp.women === "1", today: sp.today === "1",
  });
  const labels = { verified: t("browse.verified"), perHour: t("browse.perHour"), isNew: t("trust.new"), today: t("card.today") };

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{t("browse.title")}</h1>
      <form className="card mb-6 grid gap-3 sm:grid-cols-5" method="get">
        <select name="category" defaultValue={sp.category ?? ""} aria-label="Service">
          <option value="">{t("browse.allServices")}</option>
          {CATEGORY_KEYS.map((k) => <option key={k} value={k}>{lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</option>)}
        </select>
        <select name="area" defaultValue={sp.area ?? ""} aria-label="Area">
          <option value="">{t("browse.allAreas")}</option>
          {AREAS.map((a) => <option key={a}>{a}</option>)}
        </select>
        <select name="language" defaultValue={sp.language ?? ""} aria-label="Language">
          <option value="">{t("browse.allLanguages")}</option>
          {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
        </select>
        <input name="maxPrice" type="number" min={200} step={50} placeholder={t("browse.maxPrice")} defaultValue={sp.maxPrice ?? ""} aria-label={t("browse.maxPrice")} />
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="women" value="1" defaultChecked={sp.women === "1"} /> {t("browse.womenCompanions")}
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="today" value="1" defaultChecked={sp.today === "1"} /> {t("home.todayOnly")}
        </label>
        <button className="btn btn-primary">{t("browse.apply")}</button>
      </form>
      {!viewer ? <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm" data-testid="browse-free">{t("profile.photoBlurred")} <Link href="/signup" className="underline">{t("lock.signup")}</Link></p> : null}

      {list.length === 0 && <p className="muted">{t("browse.none")}</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {list.map((c) => <li key={c.user.id}><CompanionCard c={c} photo={photoUrl(viewer, c.user)} lang={lang} labels={labels} /></li>)}
      </ul>
    </div>
  );
}
