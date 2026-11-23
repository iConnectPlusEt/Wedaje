import Link from "next/link";
import { EarnCalculator } from "@/components/EarnCalculator";
import { getT } from "@/i18n";
import { getCurrentUser } from "@/lib/auth";
import { CATEGORIES, CATEGORY_GROUPS } from "@/lib/constants";
import { feeRate } from "@/lib/fees";
import { contactPhone, telLink } from "@/lib/contact-info";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Earn with Wedaj" }, description: "Get paid to be good company in Addis Ababa. Free to join, verified customers, public places only." };

export default async function EarnPage() {
  const { t, lang } = await getT();
  const user = await getCurrentUser();
  const start = user ? (user.profile ? "/profile" : "/become-companion") : "/signup?as=companion";
  const steps = [t("earn.s1"), t("earn.s2"), t("earn.s3"), t("earn.s4")];
  const safe = [t("earn.safe1"), t("earn.safe2"), t("earn.safe3"), t("earn.safe4")];
  return (
    <div className="mx-auto max-w-2xl space-y-8" data-testid="earn-page">
      <section className="space-y-3">
        <span className="pill bg-accent-soft text-accent-dark">{t("earn.free")}</span>
        <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{t("earn.title")}</h1>
        <p className="text-lg text-muted">{t("earn.lead")}</p>
        <Link href={start} className="btn btn-primary w-full sm:w-auto" data-testid="earn-start">{t("earn.start")}</Link>
      </section>

      <EarnCalculator rate={feeRate()} labels={{ title: t("earn.calcTitle"), rate: t("earn.rate"), hours: t("earn.hours"), perMonth: t("earn.perMonth"), note: t("earn.calcNote") }} />

      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t("earn.howTitle")}</h2>
        <ol className="space-y-2">
          {steps.map((s, i) => (
            <li key={s} className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand font-bold text-white">{i + 1}</span>
              <span className="pt-1">{s}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">{t("earn.offerTitle")}</h2>
        <div className="space-y-3">
          {CATEGORY_GROUPS.map((g) => (
            <div key={g.key}>
              <h3 className="mb-1 text-sm font-bold text-muted">{g.icon} {lang === "am" ? g.labelAm : g.label}</h3>
              <div className="flex flex-wrap gap-2">
                {g.items.map((k) => <span key={k} className="rounded-full border border-line bg-white px-3 py-1 text-sm">{CATEGORIES[k].icon} {lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</span>)}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold">{t("earn.whoTitle")}</h2>
        <p>{t("earn.who")}</p>
      </section>

      <section className="card space-y-2" data-testid="earn-fee">
        <h2 className="text-xl font-bold">{t("earn.feeTitle")}</h2>
        <p>{t("earn.fee")}</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold">{t("earn.safeTitle")}</h2>
        <ul className="space-y-2">{safe.map((s) => <li key={s} className="flex gap-2"><span className="text-brand" aria-hidden="true">✓</span><span>{s}</span></li>)}</ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-bold">{t("earn.familyTitle")}</h2>
        <p>{t("earn.family")}</p>
        <p>📞 <a href={telLink()} className="font-semibold underline">{contactPhone()}</a></p>
      </section>

      <Link href={start} className="btn btn-primary w-full">{t("earn.start")}</Link>
    </div>
  );
}
