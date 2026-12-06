import Link from "next/link";
import { CoffeeScene } from "@/components/CoffeeScene";
import { ExampleCards } from "@/components/ExampleCards";
import { Icon } from "@/components/Icon";
import { getT } from "@/i18n";
import { listCompanions } from "@/lib/companion-list";
import { formatEtb } from "@/lib/pricing";

export const dynamic = "force-dynamic";
export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("hiw.title"), description: t("simple.lead") };
}

// Everything that explains Wedaj, kept off the home page so people can find local friends first.
export default async function HowItWorksPage() {
  const { t, lang } = await getT();
  const all = await listCompanions();
  const HOW = [["shield", t("simple.how1"), t("simple.how1t")], ["pin", t("simple.how2"), t("simple.how2t")], ["heart", t("simple.how3"), t("simple.how3t")]] as const;
  const SAFE = [t("hiw.safe1"), t("hiw.safe2"), t("hiw.safe3"), t("hiw.safe4")];
  return (
    <div className="mx-auto max-w-3xl space-y-8" data-testid="how-it-works-page">
      <div className="-mx-4 h-28 overflow-hidden sm:mx-0 sm:h-52 sm:rounded-[var(--radius-card)]">
        <CoffeeScene label={t("home5.sceneAlt")} />
      </div>
      <section className="space-y-2">
        <h1 className="text-3xl font-extrabold leading-tight">{t("hiw.title")}</h1>
        <p className="text-lg font-semibold">{t("simple.h1")}</p>
        <p className="text-muted">{t("simple.lead")}</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t("home.howTitle")}</h2>
        <ol className="grid gap-3 sm:grid-cols-3" data-testid="how-it-works">
          {HOW.map(([icon, title, text], i) => (
            <li key={title} className="reveal flex items-start gap-3 sm:block sm:space-y-2">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand" aria-hidden="true"><Icon name={icon} size={24} /></span>
              <span><strong className="block">{i + 1}. {title}</strong><span className="text-sm text-muted">{text}</span></span>
            </li>
          ))}
        </ol>
      </section>

      <section className="reveal space-y-3" data-testid="home-examples">
        <h2 className="text-xl font-bold">{t("ex.title")}</h2>
        <ExampleCards all={all} t={t} lang={lang} />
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
            <li key={n} className="reveal relative">
              <span aria-hidden="true" className="absolute -left-[29px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand ring-4 ring-soft" />
              <p className="text-sm font-semibold text-brand">{t(`story.when${n}`)}</p>
              <p>{t(`story.step${n}`)}</p>
            </li>
          ))}
        </ol>
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-white p-3 text-center text-sm" data-testid="story-money">
          <div><strong className="block text-base">{formatEtb(1500, lang)}</strong><span className="text-muted">{t("story.paid")}</span></div>
          <div><strong className="block text-base">{formatEtb(1350, lang)}</strong><span className="text-muted">{t("story.kept")}</span></div>
          <div><strong className="block text-base">{formatEtb(150, lang)}</strong><span className="text-muted">{t("story.fee")}</span></div>
        </div>
      </section>

      <section className="reveal space-y-2" data-testid="hiw-safe">
        <h2 className="text-xl font-bold">{t("hiw.safeTitle")}</h2>
        <ul className="space-y-1">{SAFE.map((x) => <li key={x}>✓ {x}</li>)}</ul>
        <Link href="/safety" className="text-sm font-semibold text-brand">{t("hiw.safeMore")} →</Link>
      </section>

      <Link href="/earn" className="flex items-center justify-between gap-3 rounded-3xl bg-brand p-5 text-white">
        <span>
          <strong className="block text-lg">{t("home2.earnTitle")}</strong>
          <span className="text-sm text-white/85">{t("home2.earnText")}</span>
        </span>
        <span className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-semibold text-brand">{t("home2.earnCta")}</span>
      </Link>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Link href="/" className="btn btn-primary" data-testid="hiw-find">{t("simple.find")}</Link>
        <Link href="/request" className="btn btn-ghost">{t("cc.cta")}</Link>
      </div>
    </div>
  );
}
