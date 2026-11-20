import Link from "next/link";
import { CompanionCard } from "@/components/CompanionCard";
import { getT } from "@/i18n";
import { AREAS, CATEGORIES, CATEGORY_KEYS, LANGUAGES } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth";
import { AGE_BANDS, listCompanions } from "@/lib/companion-list";
import { photoUrl } from "@/lib/photos";
import { SORTS } from "@/lib/search";

export const dynamic = "force-dynamic";

type SP = { q?: string; category?: string; area?: string; language?: string; maxPrice?: string; women?: string; today?: string; age?: string; sort?: string };
const FILTER_KEYS = ["area", "language", "maxPrice", "women", "today", "age"] as const;

export default async function CompanionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { t, lang } = await getT();
  const viewer = await getCurrentUser();
  const list = await listCompanions({
    q: sp.q, category: sp.category, area: sp.area, language: sp.language, age: sp.age, sort: sp.sort,
    maxPrice: Number(sp.maxPrice) || undefined, women: sp.women === "1", today: sp.today === "1",
  });
  const labels = { verified: t("browse.verified"), perHour: t("browse.perHour"), isNew: t("trust.new"), today: t("card.today") };
  const href = (change: Partial<SP>) => {
    const next = new URLSearchParams(Object.entries({ ...sp, ...change }).filter(([, v]) => v) as [string, string][]);
    const qs = next.toString();
    return `/companions${qs ? `?${qs}` : ""}`;
  };
  const activeFilters = FILTER_KEYS.filter((k) => sp[k]).length;
  const anything = activeFilters > 0 || !!sp.q || !!sp.category;
  const chip = (on: boolean) => `shrink-0 whitespace-nowrap rounded-full border-2 px-4 py-2 text-sm ${on ? "border-brand bg-brand text-white" : "border-line bg-white"}`;
  const hidden = (keep: (keyof SP)[]) => keep.filter((k) => sp[k]).map((k) => <input key={k} type="hidden" name={k} value={sp[k]} />);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("browse.title")}</h1>

      <form method="get" className="flex gap-2" role="search" data-testid="search-form">
        {hidden(["category", ...FILTER_KEYS, "sort"])}
        <input name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Try: museum, football, Bole, Tigrinya" aria-label="Search companions"
          className="min-h-12 w-full flex-1 rounded-full border border-line bg-white px-4" />
        <button className="btn btn-primary !px-5">Search</button>
      </form>

      <nav aria-label="Activities" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-testid="activity-chips">
        <Link href={href({ category: undefined })} className={chip(!sp.category)}>All</Link>
        {CATEGORY_KEYS.map((k) => (
          <Link key={k} href={href({ category: k })} className={chip(sp.category === k)} data-testid={`chip-${k}`}>
            {lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}
          </Link>
        ))}
      </nav>

      <details className="card" open={activeFilters > 0} data-testid="filters">
        <summary className="cursor-pointer font-semibold">Filters{activeFilters ? ` (${activeFilters})` : ""}</summary>
        <form method="get" className="mt-3 grid grid-cols-2 gap-3">
          {hidden(["q", "category", "sort"])}
          <label className="text-sm">Area
            <select name="area" defaultValue={sp.area ?? ""}><option value="">{t("browse.allAreas")}</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
          </label>
          <label className="text-sm">Language
            <select name="language" defaultValue={sp.language ?? ""}><option value="">{t("browse.allLanguages")}</option>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select>
          </label>
          <label className="text-sm">Age
            <select name="age" defaultValue={sp.age ?? ""}><option value="">Any age</option>{AGE_BANDS.map((b) => <option key={b} value={b}>{b === "51-99" ? "51+" : b.replace("-", "–")}</option>)}</select>
          </label>
          <label className="text-sm">{t("browse.maxPrice")}
            <input name="maxPrice" type="number" inputMode="numeric" min={200} step={50} placeholder="Any" defaultValue={sp.maxPrice ?? ""} />
          </label>
          <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="today" value="1" defaultChecked={sp.today === "1"} className="h-5 w-5" /> {t("home.todayOnly")}</label>
          <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="women" value="1" defaultChecked={sp.women === "1"} className="h-5 w-5" /> {t("browse.womenCompanions")}</label>
          <button className="btn btn-primary col-span-2">{t("browse.apply")}</button>
        </form>
      </details>

      <div className="flex items-center justify-between gap-2">
        <p className="text-sm" data-testid="result-count"><strong>{list.length}</strong> {list.length === 1 ? "person" : "people"}{anything && <> · <Link href="/companions" className="underline">Clear</Link></>}</p>
        <form method="get" className="flex items-center gap-1 text-sm">
          {hidden(["q", "category", ...FILTER_KEYS])}
          <label htmlFor="sort" className="muted">Sort</label>
          <select id="sort" name="sort" defaultValue={sp.sort ?? "recommended"} className="!min-h-10 !w-auto !py-1" data-testid="sort">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="rounded-full border border-line px-3 py-2">Go</button>
        </form>
      </div>

      {!viewer && <p className="rounded-xl bg-amber-50 p-3 text-sm" data-testid="browse-free">{t("profile.photoBlurred")} <Link href="/signup" className="underline">{t("lock.signup")}</Link></p>}

      {list.length === 0 ? (
        <div className="card space-y-2 text-center" data-testid="no-results">
          <p>Nobody matches that yet.</p>
          <Link href="/companions" className="btn btn-ghost">See everyone</Link>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {list.map((c) => <li key={c.user.id}><CompanionCard c={c} photo={photoUrl(viewer, c.user)} lang={lang} labels={labels} /></li>)}
        </ul>
      )}
    </div>
  );
}
