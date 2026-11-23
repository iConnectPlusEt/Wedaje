import Link from "next/link";
import { ExampleCards } from "@/components/ExampleCards";
import { PersonTile } from "@/components/PersonTile";
import { getT } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { listCompanions } from "@/lib/companion-list";
import { CATEGORIES } from "@/lib/constants";
import { cardPhoto } from "@/lib/photos";
import { db } from "@/lib/db";
import { hasPrefs, rankForYou } from "@/lib/match";

export const dynamic = "force-dynamic";

// The few activities people look for most; everything else is behind "More".
const QUICK = ["COFFEE", "GUIDE", "CONVERSATION", "EVENT", "AIRPORT"] as const;

/** Home: people first. A title, a search field, a row of activities, then the people. Almost no words. */
export default async function Home({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const { t, lang } = await getT();
  const viewer = await getCurrentUser();
  const { all: everyone } = await searchParams;
  let all = await listCompanions();
  // "For you": signed-in people who told us what they like see the best matches first, with the reason.
  const isCustomer = !!viewer && viewer.role !== "COMPANION";
  const personal = isCustomer && hasPrefs(viewer!) && everyone !== "1";
  const reasons = new Map<string, string>();
  if (personal) {
    const [favs, booked] = await Promise.all([
      db.favorite.findMany({ where: { userId: viewer!.id }, select: { companionId: true } }),
      db.booking.findMany({ where: { customerId: viewer!.id }, select: { category: true }, take: 50 }),
    ]);
    const ranked = rankForYou(all.filter((c) => c.user.id !== viewer!.id).map((c) => ({ c, candidate: {
      id: c.user.id, categories: c.profile.categories, interests: c.profile.interests, personality: c.profile.personality,
      bio: c.profile.bio, headline: c.profile.headline, languages: c.profile.languages, areas: c.profile.areas,
      hourlyRate: c.profile.hourlyRate, ready: c.ready,
    } })), { ...viewer!, savedIds: favs.map((f) => f.companionId), pastCategories: booked.map((b) => b.category) });
    all = ranked.map((r) => r.c);
    for (const r of ranked) if (r.match.reasons[0]) reasons.set(r.c.user.id, r.match.reasons[0].text[lang === "am" ? "am" : "en"]);
  }
  const shown = all.slice(0, 12);
  const chip = "shrink-0 whitespace-nowrap rounded-full bg-soft px-4 py-2 text-sm font-medium text-ink hover:bg-line";

  return (
    <div className="mx-auto max-w-5xl">
      <header className="pb-3">
        <h1 className="large-title">{t("home4.title")}</h1>
        <p className="mt-1 text-[15px] text-muted">{t("home4.sub")}</p>
      </header>

      <div className="sticky top-[49px] z-20 -mx-4 bg-white/85 px-4 pb-3 pt-1 backdrop-blur-xl" data-testid="home-search">
        <form action="/companions" method="get" role="search" className="relative">
          <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input name="q" type="search" placeholder={t("home4.search")} aria-label={t("search.go")} enterKeyHint="search"
            className="!min-h-11 !rounded-xl !pl-10 text-[17px]" />
        </form>
        <nav aria-label="Activities" className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4" data-testid="home-groups">
          <Link href="/companions" className={`${chip} !bg-ink !text-white`}>{t("search.all")}</Link>
          {QUICK.map((k) => (
            <Link key={k} href={`/companions?category=${k}`} className={chip} data-testid={`quick-${k}`}>
              {CATEGORIES[k].icon} {t(`quick.${k}`)}
            </Link>
          ))}
          <Link href="/experiences" className={chip}>{t("home4.more")}</Link>
        </nav>
      </div>

      {isCustomer && !hasPrefs(viewer!) && (
        <Link href="/preferences" className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand-dark" data-testid="prefs-nudge">
          <span>✨ {t("pref.nudge")}</span><span aria-hidden="true">›</span>
        </Link>
      )}
      {isCustomer && hasPrefs(viewer!) && (
        <div className="flex items-center justify-between pt-2" data-testid="for-you-bar">
          <h2 className="text-xl font-bold">{personal ? t("foryou.title") : t("foryou.everyone")}</h2>
          <div className="flex gap-3 text-sm">
            <Link href={personal ? "/?all=1" : "/"} className="text-brand" data-testid="for-you-toggle">{personal ? t("foryou.everyone") : t("foryou.title")}</Link>
            <Link href="/preferences" className="text-brand">{t("foryou.edit")}</Link>
          </div>
        </div>
      )}

      <section className="pt-2" data-testid="home-companions">
        {shown.length === 0 ? (
          <div className="space-y-4 py-4" data-testid="no-companions">
            <p className="text-muted">{t("home3.joining")}</p>
            <ExampleCards all={all} t={t} lang={lang} />
            <Link href="/request" className="btn btn-primary w-full sm:w-auto" data-testid="concierge-link">{t("cc.cta")}</Link>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((c) => (
              <li key={c.user.id}><PersonTile c={c} photo={cardPhoto(viewer, c.user)} lang={lang} perHour={t("tile.hr")} reason={reasons.get(c.user.id)} /></li>
            ))}
          </ul>
        )}
        {all.length > shown.length && <Link href="/companions" className="btn btn-ghost mt-6 w-full">{t("home4.showAll")}</Link>}
      </section>

      <nav className="mt-10 flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-line pt-5 text-sm" aria-label="More">
        <Link href="/how-it-works" className="text-brand" data-testid="how-link">{t("nav.how")}</Link>
        {viewer?.role !== "COMPANION" && <Link href="/earn" className="text-brand" data-testid="home-earn">{t("home4.earn")}</Link>}
        <Link href="/safety" className="text-brand">{t("nav.safety")}</Link>
      </nav>
    </div>
  );
}
