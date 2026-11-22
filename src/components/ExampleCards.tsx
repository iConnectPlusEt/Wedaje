// "What people book": concrete examples in the customer's words, each with the lowest price a listed local friend
// charges for it today. A card opens the search, or the request form when nobody offers that activity yet.
import Link from "next/link";
import type { T } from "@/i18n";
import type { ListedCompanion } from "@/lib/companion-list";
import { CATEGORIES } from "@/lib/constants";
import { formatEtb } from "@/lib/pricing";

const EXAMPLES = [
  { k: "GUIDE", icon: "🏙️", key: "ex.guide" },
  { k: "CONVERSATION", icon: "🗣️", key: "ex.english" },
  { k: "EVENT", icon: "🎉", key: "ex.event" },
  { k: "AIRPORT", icon: "✈️", key: "ex.airport" },
  { k: "CLINIC", icon: "🏥", key: "ex.clinic" },
  { k: "FOOD", icon: "🍲", key: "ex.food" },
] as const;

export function ExampleCards({ all, t, lang }: { all: ListedCompanion[]; t: T; lang: string }) {
  return (
    <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0" data-testid="example-cards">
      {EXAMPLES.map((e) => {
        const offering = all.filter((c) => c.profile.categories.split(",").includes(e.k));
        const from = offering.length ? Math.min(...offering.map((c) => c.profile.hourlyRate)) : null;
        const href = offering.length ? `/companions?category=${e.k}` : `/request?activity=${e.k}`;
        return (
          <li key={e.k} className="w-[70%] shrink-0 snap-start sm:w-auto">
            <Link href={href} className="flex h-full flex-col gap-2 rounded-2xl border border-line bg-white p-4 shadow-sm hover:border-brand" data-testid={`example-${e.k}`}>
              <span className="text-3xl" aria-hidden="true">{e.icon}</span>
              <strong className="leading-snug">“{t(e.key)}”</strong>
              <span className="mt-auto text-sm text-muted">
                {lang === "am" ? CATEGORIES[e.k].labelAm : CATEGORIES[e.k].label} · {from != null
                  ? `${t("ex.from")} ${formatEtb(from, lang)} ${t("browse.perHour")}`
                  : `${t("ex.fromAbout")} ${formatEtb(400, lang)} ${t("browse.perHour")}`}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
