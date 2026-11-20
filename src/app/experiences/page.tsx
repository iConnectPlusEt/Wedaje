import Link from "next/link";
import { getT } from "@/i18n";
import { listCompanions } from "@/lib/companion-list";
import { CATEGORIES, CATEGORY_GROUPS } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const metadata = { title: "Activities | Wedaj" };

export default async function ExperiencesPage() {
  const { t, lang } = await getT();
  const all = await listCompanions();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">{t("exp.title")}</h1>
        <p className="text-muted">{t("exp.subtitle")}</p>
      </div>
      {CATEGORY_GROUPS.map((g) => (
        <section key={g.key} className="space-y-2" data-testid={`exp-group-${g.key}`}>
          <h2 className="flex items-center justify-between text-xl font-bold">
            <span>{g.icon} {lang === "am" ? g.labelAm : g.label}</span>
            <Link href={`/companions?group=${g.key}`} className="text-sm font-semibold text-brand">{t("simple.seeAll")}</Link>
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {g.items.map((k) => {
              const n = all.filter((c) => c.profile.categories.split(",").includes(k)).length;
              return (
                <li key={k}>
                  <Link href={`/companions?category=${k}`} className="flex h-full items-center gap-3 rounded-2xl border border-line bg-white p-3 hover:border-brand" data-testid={`exp-${k}`}>
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-soft text-2xl" aria-hidden="true">{CATEGORIES[k].icon}</span>
                    <span className="min-w-0 flex-1">
                      <strong className="block">{lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</strong>
                      <span className="text-sm text-muted">{lang === "am" ? CATEGORIES[k].detailAm : CATEGORIES[k].detail}</span>
                    </span>
                    {n > 0 ? <span className="pill shrink-0 bg-brand-soft text-brand-dark">{n}</span> : <span className="pill shrink-0 bg-soft text-muted">{t("exp.soon")}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="text-sm text-muted">{t("exp.note")}</p>
    </div>
  );
}
