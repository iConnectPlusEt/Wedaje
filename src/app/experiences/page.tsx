import Link from "next/link";
import { getT } from "@/i18n";
import { listCompanions } from "@/lib/companion-list";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/constants";

export const dynamic = "force-dynamic";
export const metadata = { title: "Experiences | Wedaj" };

export default async function ExperiencesPage() {
  const { t, lang } = await getT();
  const all = await listCompanions();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t("exp.title")}</h1>
        <p className="muted">{t("exp.subtitle")}</p>
      </div>
      <ul className="space-y-3">
        {CATEGORY_KEYS.map((k) => {
          const n = all.filter((c) => c.profile.categories.split(",").includes(k)).length;
          return (
            <li key={k}>
              <Link href={`/companions?category=${k}`} className="card flex items-center gap-3 hover:border-brand" data-testid={`exp-${k}`}>
                <span className="text-2xl" aria-hidden="true">{CATEGORIES[k].icon}</span>
                <span className="flex-1">
                  <strong className="block">{lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</strong>
                  <span className="text-sm muted">{lang === "am" ? CATEGORIES[k].detailAm : CATEGORIES[k].detail} · {CATEGORIES[k].minHours}+ h</span>
                </span>
                <span className="shrink-0 text-sm font-semibold text-brand">{n > 0 ? `${n} ${t("exp.available")}` : ""}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="text-sm muted">{t("exp.note")}</p>
    </div>
  );
}
