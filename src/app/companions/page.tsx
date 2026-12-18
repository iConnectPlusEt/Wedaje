import Link from "next/link";
import { PersonTile } from "@/components/PersonTile";
import { CompanionCard } from "@/components/CompanionCard";
import { BrowseMode } from "@/components/BrowseMode";
import { hasPrefs, rankForYou } from "@/lib/match";
import { getT } from "@/i18n";
import type { DictKey } from "@/i18n/en";
import { AREAS, CATEGORIES, CATEGORY_GROUPS, CATEGORY_KEYS, LANGUAGES } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth";
import { AGE_BANDS, listCompanions } from "@/lib/companion-list";
import { cardPhoto } from "@/lib/photos";
import { SORTS } from "@/lib/search";
import { NearbyAreaButton } from "@/components/NearbyAreaButton";

export const dynamic = "force-dynamic";

type SP = { q?: string; group?: string; category?: string; area?: string; language?: string; maxPrice?: string; women?: string; today?: string; age?: string; sort?: string };
const FILTER_KEYS = ["area", "language", "maxPrice", "women", "today", "age"] as const;

export default async function CompanionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { t, lang } = await getT();
  const viewer = await getCurrentUser();
  let list = await listCompanions({
    viewerId: viewer?.id, q: sp.q, group: sp.group, category: sp.category, area: sp.area, language: sp.language, age: sp.age, sort: sp.sort,
    maxPrice: Number(sp.maxPrice) || undefined, women: sp.women === "1", today: sp.today === "1",
  });
  const hasResultFilters = !!(sp.q || sp.group || sp.category || sp.area || sp.language || sp.maxPrice || sp.women || sp.today || sp.age);
  // The unfiltered list is only needed for empty-state suggestions; don't load every profile on normal searches.
  const everyone = list.length === 0 && hasResultFilters ? await listCompanions({ viewerId: viewer?.id }) : list;
  // "Best match": only for people who told us what they like.
  const canMatch = !!viewer && viewer.role !== "COMPANION" && hasPrefs(viewer);
  if (canMatch && sp.sort === "match") {
    list = rankForYou(list.map((c) => ({ c, candidate: {
      id: c.user.id, categories: c.profile.categories, interests: c.profile.interests, personality: c.profile.personality,
      bio: c.profile.bio, headline: c.profile.headline, languages: c.profile.languages, areas: c.profile.areas, hourlyRate: c.profile.hourlyRate, ready: c.ready,
    } })), viewer!).map((r) => r.c);
  }
  const href = (change: Partial<SP>) => {
    const next = new URLSearchParams(Object.entries({ ...sp, ...change }).filter(([, v]) => v) as [string, string][]);
    const qs = next.toString();
    return `/companions${qs ? `?${qs}` : ""}`;
  };
  const activeFilters = FILTER_KEYS.filter((k) => sp[k]).length;
  const anything = activeFilters > 0 || !!sp.q || !!sp.category || !!sp.group;
  const group = CATEGORY_GROUPS.find((g) => g.key === sp.group);
  const activityKeys = group ? group.items : CATEGORY_KEYS;
  const chip = (on: boolean) => `shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium ${on ? "bg-ink text-white" : "bg-soft text-ink"}`;
  const smallChip = (on: boolean) => `shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium ${on ? "bg-brand-soft text-brand-dark ring-1 ring-brand" : "bg-soft text-ink"}`;
  const hidden = (keep: (keyof SP)[]) => keep.filter((k) => sp[k]).map((k) => <input key={k} type="hidden" name={k} value={sp[k]} />);

  return (
    <div className="space-y-3">
      <h1 className="large-title">{t("browse.title")}</h1>

      <form method="get" className="relative" role="search" data-testid="search-form" data-analytics-form="search">
        {hidden(["group", "category", ...FILTER_KEYS, "sort"])}
        <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input name="q" type="search" defaultValue={sp.q ?? ""} placeholder={t("home4.search")} aria-label={t("search.go")} enterKeyHint="search"
          className="!min-h-11 !rounded-xl !pl-10 text-[17px]" />
      </form>
      <NearbyAreaButton hrefTemplate={href({ area: "__NEARBY_AREA__" })} selectedArea={sp.area}
        labels={{ find: t("nearby.find"), finding: t("nearby.finding"), permission: t("nearby.permission"), unavailable: t("nearby.unavailable"), outside: t("nearby.outside"), selected: t("nearby.selected"), privacy: t("nearby.privacy") }} />

      <nav aria-label="Activity groups" className="scroll-row -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-testid="group-chips">
        <Link href={href({ group: undefined, category: undefined })} className={chip(!sp.group && !sp.category)} data-analytics-event="companion_filter_all">{t("search.all")}</Link>
        {CATEGORY_GROUPS.map((g) => (
          <Link key={g.key} href={href({ group: g.key, category: undefined })} className={chip(sp.group === g.key)} data-testid={`gchip-${g.key}`} data-analytics-event={`group_${g.key}`}>
            {lang === "am" ? g.labelAm : g.label}
          </Link>
        ))}
      </nav>
      {(group || sp.category) && <nav aria-label="Activities" className="scroll-row -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" data-testid="activity-chips">
        {activityKeys.map((k) => (
          <Link key={k} href={href({ category: sp.category === k ? undefined : k })} className={smallChip(sp.category === k)} data-testid={`chip-${k}`} data-analytics-event={`activity_${k.toLowerCase()}`}>
            {lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}
          </Link>
        ))}
      </nav>}

      <section className="space-y-2" aria-label={t("search.sort")}>
        <div className="scroll-row flex items-center gap-1.5 overflow-x-auto" data-testid="sort">
          <span className="mr-1 text-xs font-semibold text-muted" data-testid="result-count"><strong>{list.length}</strong> {list.length === 1 ? t("search.person") : t("search.people")}</span>
          <span className="text-xs font-semibold text-muted">{t("search.sort")}:</span>
          {Object.keys(SORTS).map((k) => {
            const on = (sp.sort ?? "recommended") === k;
            return <Link key={k} href={href({ sort: k === "recommended" ? undefined : k })} aria-current={on ? "true" : undefined} data-testid={`sort-${k}`} data-analytics-event={`companion_sort_${k}`} className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold sm:px-3 sm:py-1.5 sm:text-xs ${on ? "bg-ink text-white" : "bg-soft text-ink"}`}>{t(`sort.${k}` as DictKey)}</Link>;
          })}
          {canMatch && <Link href={href({ sort: "match" })} aria-current={sp.sort === "match" ? "true" : undefined} data-testid="sort-match" data-analytics-event="companion_sort_match" className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${sp.sort === "match" ? "bg-ink text-white" : "bg-soft text-ink"}`}>✨ {t("sort.match")}</Link>}
        </div>
      </section>
      <details className="ios-group" open={activeFilters > 0} data-testid="filters">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-semibold" data-analytics-event="companion_filters_toggle">
          <span>{t("search.filters")}{activeFilters ? ` (${activeFilters})` : ""}</span>
          <span aria-hidden="true" className="text-sm font-normal text-muted">⌄</span>
        </summary>
        <div className="space-y-3 bg-white p-4">
        <form method="get" className="mt-3 grid grid-cols-2 gap-3">
          {hidden(["q", "group", "category", "sort"])}
          <label className="text-sm">{t("search.area")}
            <select name="area" defaultValue={sp.area ?? ""} data-analytics-event="filter_area_select"><option value="">{t("browse.allAreas")}</option>{AREAS.map((a) => <option key={a}>{a}</option>)}</select>
          </label>
          <label className="text-sm">{t("search.language")}
            <select name="language" defaultValue={sp.language ?? ""} data-analytics-event="filter_language_select"><option value="">{t("browse.allLanguages")}</option>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select>
          </label>
          <label className="text-sm">{t("search.age")}
            <select name="age" defaultValue={sp.age ?? ""} data-analytics-event="filter_age_select"><option value="">{t("search.anyAge")}</option>{AGE_BANDS.map((b) => <option key={b} value={b}>{b === "51-99" ? "51+" : b.replace("-", "–")}</option>)}</select>
          </label>
          <label className="text-sm">{t("browse.maxPrice")}
            <input name="maxPrice" type="number" inputMode="numeric" min={200} step={50} placeholder={t("search.any")} defaultValue={sp.maxPrice ?? ""} />
          </label>
          <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="today" value="1" defaultChecked={sp.today === "1"} className="h-5 w-5" data-analytics-event="filter_today_toggle" /> {t("home.todayOnly")}</label>
          <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" name="women" value="1" defaultChecked={sp.women === "1"} className="h-5 w-5" data-analytics-event="filter_women_toggle" /> {t("browse.womenCompanions")}</label>
          <button className="btn btn-primary col-span-2" data-analytics-event="companion_filter_apply">{t("browse.apply")}</button>
        </form>
        </div>
      </details>
      {anything && <Link href="/companions" className="inline-block text-sm text-brand" data-analytics-event="companion_filter_clear">{t("search.clear")}</Link>}

      {list.length === 0 ? (
        <div className="space-y-4">
          <div className="card space-y-2 text-center" data-testid="no-results">
            <p>{everyone.length === 0 ? t("search.noApprovedYet") : t("search.noneYet")}</p>
            {everyone.length === 0 && viewer?.role !== "COMPANION" && (
              <Link href={viewer ? "/become-companion" : "/signup?as=companion"} className="btn btn-secondary" data-analytics-event="empty_directory_become_companion">{t("su.be")}</Link>
            )}
            <Link href={`/request${sp.category ? `?activity=${encodeURIComponent(sp.category)}` : ""}`} className="btn btn-primary" data-testid="concierge-link">{t("cc.cta")}</Link>
            <Link href="/companions" className="btn btn-ghost">{t("search.clear")}</Link>
          </div>
          {everyone.length > 0 && (
            <>
              <h2 className="text-lg font-bold">{t("search.others")}</h2>
              <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:grid-cols-4" data-testid="suggestions">
                {everyone.slice(0, 6).map((c, i) => <li key={c.user.id}><PersonTile c={c} photo={cardPhoto(viewer, c.user)} lang={lang} index={i} /></li>)}
              </ul>
            </>
          )}
        </div>
      ) : (
        <BrowseMode
          labels={{
            grid: t("browse.viewGrid"), focus: t("browse.viewFocus"), back: t("browse.back"), next: t("browse.next"),
            ofCount: t("browse.ofCount"), tapOpen: t("browse.tapOpen"), end: t("browse.focusEnd"),
          }}
          grid={
            <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
              {list.map((c, i) => <li key={c.user.id}><PersonTile c={c} photo={cardPhoto(viewer, c.user)} lang={lang} index={i} /></li>)}
            </ul>
          }
          slides={list.map((c) => (
            <CompanionCard key={c.user.id} c={c} photo={cardPhoto(viewer, c.user)} lang={lang}
              labels={{ verified: t("browse.verified"), perHour: t("browse.perHour"), joined: t("card.joined"), today: t("card.today"), photos: t("card.photos") }} />
          ))}
        />
      )}
    </div>
  );
}
