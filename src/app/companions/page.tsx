import Link from "next/link";
import { CompanionCard } from "@/components/CompanionCard";
import { getT } from "@/i18n";
import type { DictKey } from "@/i18n/en";
import { AREAS, CATEGORIES, CATEGORY_GROUPS, CATEGORY_KEYS, LANGUAGES } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth";
import { AGE_BANDS, listCompanions } from "@/lib/companion-list";
import { cardPhoto } from "@/lib/photos";
import { SORTS } from "@/lib/search";

export const dynamic = "force-dynamic";

type SP = { q?: string; group?: string; category?: string; area?: string; language?: string; maxPrice?: string; women?: string; today?: string; age?: string; sort?: string };
const FILTER_KEYS = ["area", "language", "maxPrice", "women", "today", "age"] as const;

export const metadata = { title: "Find a companion in Addis Ababa | Wedaj" };

export default async function CompanionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { t, lang } = await getT();
  const viewer = await getCurrentUser();
  const everyone = await listCompanions();
  const list = await listCompanions({
    q: sp.q, group: sp.group, category: sp.category, area: sp.area, language: sp.language, age: sp.age, sort: sp.sort,
    maxPrice: Number(sp.maxPrice) || undefined, women: sp.women === "1", today: sp.today === "1",
  });
  const labels = { verified: t("browse.verified"), perHour: t("browse.perHour"), isNew: t("trust.new"), today: t("card.today"), photos: t("card.photos") };
  const href = (change: Partial<SP>) => {
    const next = new URLSearchParams(Object.entries({ ...sp, ...change }).filter(([, v]) => v) as [string, string][]);
    const qs = next.toString();
    return `/companions${qs ? `?${qs}` : ""}`;
  };
  const activeFilters = FILTER_KEYS.filter((k) => sp[k]).length;
  const anything = activeFilters > 0 || !!sp.q || !!sp.category || !!sp.group;
  const group = CATEGORY_GROUPS.find((g) => g.key === sp.group);
  // Activities people can book right now come first; ones nobody offers yet are shown dimmed.
  const offered = (k: string) => everyone.filter((c) => c.profile.categories.split(",").includes(k)).length;
  const activityKeys = [...(group ? group.items : CATEGORY_KEYS)].sort((a, b) => Number(offered(b) > 0) - Number(offered(a) > 0));
  const chip = (on: boolean) => `shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold ${on ? "border-brand bg-brand text-white" : "border-line bg-white"}`;
  const smallChip = (on: boolean) => `shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${on ? "bg-brand-soft text-brand-dark ring-1 ring-brand" : "bg-soft text-ink"}`;
  const hidden = (keep: (keyof SP)[]) => keep.filter((k) => sp[k]).map((k) => <input key={k} type="hidden" name={k} value={sp[k]} />);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{t("browse.title")}</h1>

      <form method="get" className="flex gap-2" role="search" data-testid="search-form">
        {hidden(["group", "category", ...FILTER_KEYS, "sort"])}
        <input name="q" type="search" defaultValue={sp.q ?? ""} placeholder={t("search.placeholder")} aria-label={t("search.go")}
          className="!min-h-12 w-full flex-1 !rounded-full !bg-soft !px-5" />
        <button className="btn btn-primary !px-5">{t("search.go")}</button>
      </form>

      <nav aria-label="Activity groups" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-testid="group-chips">
        <Link href={href({ group: undefined, category: undefined })} className={chip(!sp.group && !sp.category)}>{t("search.all")}</Link>
        {CATEGORY_GROUPS.map((g) => (
          <Link key={g.key} href={href({ group: g.key, category: undefined })} className={chip(sp.group === g.key)} data-testid={`gchip-${g.key}`}>
            <span aria-hidden="true">{g.icon}</span> {lang === "am" ? g.labelAm : g.label}
          </Link>
        ))}
      </nav>
      <nav aria-label="Activities" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-testid="activity-chips">
        {activityKeys.map((k) => (
          <Link key={k} href={href({ category: sp.category === k ? undefined : k })} className={`${smallChip(sp.category === k)}${offered(k) ? "" : " opacity-50"}`} data-testid={`chip-${k}`}>
            <span aria-hidden="true">{CATEGORIES[k].icon}</span> {lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}
          </Link>
        ))}
      </nav>

      <details className="card" open={activeFilters > 0} data-testid="filters">
        <summary className="cursor-pointer font-semibold">{t("search.filters")}{activeFilters ? ` (${activeFilters})` : ""}</summary>
        <form method="get" className="mt-3 grid grid-cols-2 gap-3">
          {hidden(["q", "group", "category", "sort"])}
          <label className="text-sm">{t("search.area")}
            <select name="area" defaultValue={sp.area ?? ""}><option value="">{t("browse.allAreas")}</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
          </label>
          <label className="text-sm">{t("search.language")}
            <select name="language" defaultValue={sp.language ?? ""}><option value="">{t("browse.allLanguages")}</option>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select>
          </label>
          <label className="text-sm">{t("search.age")}
            <select name="age" defaultValue={sp.age ?? ""}><option value="">{t("search.anyAge")}</option>{AGE_BANDS.map((b) => <option key={b} value={b}>{b === "51-99" ? "51+" : b.replace("-", "–")}</option>)}</select>
          </label>
          <label className="text-sm">{t("browse.maxPrice")}
            <input name="maxPrice" type="number" inputMode="numeric" min={200} step={50} placeholder={t("search.any")} defaultValue={sp.maxPrice ?? ""} />
          </label>
          <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="today" value="1" defaultChecked={sp.today === "1"} className="h-5 w-5" /> {t("home.todayOnly")}</label>
          <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="women" value="1" defaultChecked={sp.women === "1"} className="h-5 w-5" /> {t("browse.womenCompanions")}</label>
          <button className="btn btn-primary col-span-2">{t("browse.apply")}</button>
        </form>
      </details>

      <div className="space-y-2">
        <p className="text-sm" data-testid="result-count"><strong>{list.length}</strong> {list.length === 1 ? t("search.person") : t("search.people")}{anything && <> · <Link href="/companions" className="text-brand underline">{t("search.clear")}</Link></>}</p>
        <nav aria-label={t("search.sort")} className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4" data-testid="sort">
          <span className="shrink-0 text-xs font-semibold text-muted">{t("search.sort")}:</span>
          {Object.keys(SORTS).map((k) => {
            const on = (sp.sort ?? "recommended") === k;
            return (
              <Link key={k} href={href({ sort: k === "recommended" ? undefined : k })} aria-current={on ? "true" : undefined} data-testid={`sort-${k}`}
                className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${on ? "bg-ink text-white" : "bg-soft text-ink"}`}>
                {t(`sort.${k}` as DictKey)}
              </Link>
            );
          })}
        </nav>
      </div>

      {!viewer && <p className="rounded-xl bg-accent-soft p-3 text-sm" data-testid="browse-free">{t("profile.photoBlurred")} <Link href="/signup" className="underline">{t("lock.signup")}</Link></p>}

      {list.length === 0 ? (
        <div className="space-y-4">
          <div className="card space-y-2 text-center" data-testid="no-results">
            <p>{t("search.noneYet")}</p>
            <Link href="/companions" className="btn btn-ghost">{t("search.clear")}</Link>
          </div>
          {everyone.length > 0 && (
            <>
              <h2 className="text-lg font-bold">{t("search.others")}</h2>
              <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-testid="suggestions">
                {everyone.slice(0, 6).map((c) => <li key={c.user.id}><CompanionCard c={c} photo={cardPhoto(viewer, c.user)} lang={lang} labels={labels} /></li>)}
              </ul>
            </>
          )}
        </div>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => <li key={c.user.id}><CompanionCard c={c} photo={cardPhoto(viewer, c.user)} lang={lang} labels={labels} /></li>)}
        </ul>
      )}
    </div>
  );
}
