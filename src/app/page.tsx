import Link from "next/link";
import { ExampleCards } from "@/components/ExampleCards";
import { PersonTile } from "@/components/PersonTile";
import { getT } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { listCompanions } from "@/lib/companion-list";
import { cardPhoto } from "@/lib/photos";
import { db } from "@/lib/db";
import { hasPrefs, rankForYou } from "@/lib/match";
import { Icon } from "@/components/Icon";
import { formatEtb } from "@/lib/pricing";
import { NearbyAreaButton } from "@/components/NearbyAreaButton";
import { HomeNotificationPrompt } from "@/components/HomeNotificationPrompt";
import { pushPublicKey } from "@/lib/adapters/webpush";

export const dynamic = "force-dynamic";

// The few activities people look for most; everything else is behind "More".
const QUICK = ["COFFEE", "GUIDE", "CONVERSATION", "EVENT", "AIRPORT"] as const;

/** Home: people first. A big title, a search field, a row of activities, then the people.
 *  Under the people: how a meeting works in three steps, and two ways in for anyone still unsure. */
export default async function Home({ searchParams }: { searchParams: Promise<{ all?: string }> }) {
  const { t, lang } = await getT();
  const viewer = await getCurrentUser();
  const notificationKey = viewer ? await pushPublicKey() : null;
  const { all: everyone } = await searchParams;
  let all = await listCompanions({ viewerId: viewer?.id });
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
  const rates = all.map((c) => c.profile.hourlyRate).filter((r) => r > 0);
  const fromRate = rates.length ? Math.min(...rates) : 0;
  const chip = "shrink-0 whitespace-nowrap rounded-full bg-soft px-4 py-2 text-sm font-medium text-ink hover:bg-line";

  return (
    <div className="mx-auto max-w-5xl">
      <header className="pb-2 pt-0 sm:pb-8 sm:pt-10">
        <h1 className="hero-title">{t("home6.titleLead")} <mark className="marker">{t("home6.titleMark")}</mark> {t("home6.titleTail")}</h1>
        <p className="mt-1 max-w-xl text-[15px] text-muted sm:mt-4 sm:text-lg">{t("home4.sub")}</p>
        {fromRate > 0 && (
          <div data-testid="home-price">
            <p className="mt-0.5 text-[15px] font-semibold sm:mt-1 sm:text-lg">{t("home5.price").replace("{price}", formatEtb(fromRate, lang))}</p>
          </div>
        )}
        <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium text-ink-2 sm:mt-3 sm:gap-x-4 sm:text-sm" data-testid="home-trust">
          {([["shield", "home5.trustId"], ["pin", "home5.trustPublic"], ["signal", "home5.trustSos"]] as const).map(([icon, key]) => (
            <li key={key} className="inline-flex items-center gap-1.5"><span className="text-brand"><Icon name={icon} size={15} /></span>{t(key)}</li>
          ))}
        </ul>
      </header>

      {viewer && notificationKey && <HomeNotificationPrompt publicKey={notificationKey} labels={{
        title: t("home.notificationsTitle"), text: t("home.notificationsText"), dismiss: t("home.notificationsDismiss"), settings: t("home.notificationsSettings"),
        on: t("nt.pushOn"), turnOn: t("nt.push"), turnOff: t("nt.pushOff"), ios: t("nt.pushIos"), blocked: t("nt.pushBlocked"), unsupported: t("nt.pushNo"), hint: t("nt.pushHint"),
      }} />}

      <div className="sticky top-[49px] z-20 -mx-4 bg-bg/85 px-4 pb-1 pt-0 backdrop-blur-xl sm:pb-3 sm:pt-1" data-testid="home-search">
        <form action="/companions" method="get" role="search" className="relative" data-analytics-form="search">
          <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input name="q" type="search" placeholder={t("home4.search")} aria-label={t("search.go")} enterKeyHint="search"
            className="!min-h-11 !rounded-xl !pl-10 text-[17px]" />
        </form>
        <nav aria-label="Activities" className="scroll-row -mx-4 mt-1 flex gap-2 overflow-x-auto px-4 sm:mt-3" data-testid="home-groups">
          {QUICK.map((k) => (
            <Link key={k} href={`/companions?category=${k}`} className={`${chip} !px-3 !py-1.5 sm:!px-4 sm:!py-2`} data-testid={`quick-${k}`} data-analytics-event={`activity_${k.toLowerCase()}`}>
              {t(`quick.${k}`)}
            </Link>
          ))}
          <Link href="/experiences" className={`${chip} !px-3 !py-1.5 sm:!px-4 sm:!py-2`} data-analytics-event="companion_experience">{t("home4.more")}</Link>
        </nav>
      </div>

      <div className="mb-2 mt-1">
        <NearbyAreaButton hrefTemplate="/companions?area=__NEARBY_AREA__"
          labels={{ find: t("nearby.find"), finding: t("nearby.finding"), permission: t("nearby.permission"), unavailable: t("nearby.unavailable"), outside: t("nearby.outside"), selected: t("nearby.selected"), privacy: t("nearby.privacy") }} />
      </div>

      {isCustomer && !hasPrefs(viewer!) && (
        <Link href="/preferences" className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-brand-soft px-4 py-3 text-sm font-medium text-brand-dark" data-testid="prefs-nudge" data-analytics-event="home_preferences">
          <span className="flex items-center gap-2"><Icon name="heart" />{t("pref.nudge")}</span>
        </Link>
      )}
      {isCustomer && hasPrefs(viewer!) && (
        <div className="flex items-center justify-between pt-2" data-testid="for-you-bar">
          <h2 className="text-xl font-bold">{personal ? t("foryou.title") : t("foryou.everyone")}</h2>
          <div className="flex gap-3 text-sm">
            <Link href={personal ? "/?all=1" : "/"} className="text-brand" data-testid="for-you-toggle" data-analytics-event="home_for_you_toggle">{personal ? t("foryou.everyone") : t("foryou.title")}</Link>
            <Link href="/preferences" className="text-brand" data-analytics-event="home_edit_preferences">{t("foryou.edit")}</Link>
          </div>
        </div>
      )}

      <section className="pt-1 sm:pt-2" data-testid="home-companions">
        {shown.length === 0 ? (
          <div className="space-y-4 py-4" data-testid="no-companions">
            <p className="text-muted">{t("home3.joining")}</p>
            <ExampleCards all={all} t={t} lang={lang} />
            <Link href="/request" className="btn btn-primary w-full sm:w-auto" data-testid="concierge-link" data-analytics-event="home_request_companion">{t("cc.cta")}</Link>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((c, i) => (
              <li key={c.user.id}><PersonTile c={c} photo={cardPhoto(viewer, c.user)} lang={lang} reason={reasons.get(c.user.id)} index={i} /></li>
            ))}
          </ul>
        )}
        {all.length > shown.length && <Link href="/companions" className="btn btn-ghost mt-6 w-full" data-analytics-event="home_show_all">{t("home4.showAll")}</Link>}
      </section>

      {/* How a meeting works, in three steps; the full story stays on How it works. */}
      <section className="mt-10 rounded-[var(--radius-card)] bg-soft p-5 sm:p-6" data-testid="home-steps">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold">{t("home5.stepsTitle")}</h2>
          <Link href="/how-it-works" className="text-sm font-semibold text-brand" data-analytics-event="home_steps_more">{t("home5.stepsMore")} →</Link>
        </div>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          {([["shield", "simple.how1", "simple.how1t"], ["pin", "simple.how2", "simple.how2t"], ["heart", "simple.how3", "simple.how3t"]] as const).map(([icon, title, text], i) => (
            <li key={title} className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-card text-brand shadow-[var(--shadow-card)]" aria-hidden="true"><Icon name={icon} size={22} /></span>
              <span><strong className="block">{i + 1}. {t(title)}</strong><span className="text-sm text-muted">{t(text)}</span></span>
            </li>
          ))}
        </ol>
      </section>

      {/* Keep the customer and companion paths explicit and easy to tell apart. */}
      {shown.length > 0 && viewer?.role !== "COMPANION" && (
        <section className="mt-4 grid gap-4 sm:grid-cols-2" data-testid="home-doors">
          <Link href="/companions" className="card flex flex-col justify-between gap-3 hover:border-ink/30" data-analytics-event="home_find_friends">
            <span>
              <strong className="block text-lg">{t("home4.findTitle")}</strong>
              <span className="text-sm text-muted">{t("home4.findText")}</span>
            </span>
            <span className="font-semibold text-brand">{t("home4.findCta")} →</span>
          </Link>
          <Link href="/earn" className="flex flex-col justify-between gap-3 rounded-[var(--radius-card)] bg-brand p-4 text-white" data-analytics-event="home_become_companion">
            <span>
              <strong className="block text-lg">{t("home4.earnTitle")}</strong>
              <span className="text-sm text-white/85">{t("home4.earnText")}</span>
            </span>
            <span className="font-semibold">{t("home4.earnCta")} →</span>
          </Link>
        </section>
      )}

    </div>
  );
}
