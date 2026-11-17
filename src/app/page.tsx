import Link from "next/link";
import { getT } from "@/i18n";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/constants";

export default async function Home() {
  const { t, lang } = await getT();
  const promises = ["p1", "p2", "p3", "p4"] as const;
  const steps = ["step1", "step2", "step3", "step4", "step5"] as const;
  return (
    <div className="space-y-10">
      <section className="rounded-3xl bg-brand px-6 py-10 text-white">
        <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-white/80">{t("brand.tagline")}</p>
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{t("home.title")}</h1>
        <p className="mt-3 max-w-2xl text-lg text-white/90">{t("home.subtitle")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/companions" className="btn bg-white text-brand">{t("home.ctaBrowse")}</Link>
          <Link href="/become-companion" className="btn border-white text-white">{t("home.ctaCompanion")}</Link>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">{t("home.promisesTitle")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {promises.map((p) => (
            <div key={p} className="card">
              <h3 className="font-bold text-brand">{t(`home.${p}.title`)}</h3>
              <p className="mt-1">{t(`home.${p}.text`)}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">{t("home.howTitle")}</h2>
        <ol className="space-y-3">
          {steps.map((s, i) => (
            <li key={s} className="card flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent font-bold">{i + 1}</span>
              <span>{t(`home.${s}`)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">{t("home.servicesTitle")}</h2>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_KEYS.map((k) => (
            <Link key={k} href={`/companions?category=${k}`} className="rounded-full border border-line bg-white px-4 py-2">
              {lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}
            </Link>
          ))}
        </div>
        <p className="mt-4 muted">{t("home.never")}</p>
      </section>
    </div>
  );
}
