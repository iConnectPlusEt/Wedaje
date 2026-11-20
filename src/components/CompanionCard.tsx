import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { CATEGORIES, isCategory } from "@/lib/constants";
import type { ListedCompanion } from "@/lib/companion-list";
import { formatEtb } from "@/lib/pricing";

/** Public companion card: photo, first name, badge, area, languages, rate, tags, reply time and last active. */
export function CompanionCard({ c, photo, lang, labels }: {
  c: ListedCompanion;
  photo: string | null;
  lang: string;
  labels: { verified: string; perHour: string; isNew: string; today: string };
}) {
  const p = c.profile;
  const tags = [...p.categories.split(",").filter(isCategory).map((k) => (lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label)).slice(0, 2), ...p.personality.split(",").filter(Boolean).slice(0, 2)];
  return (
    <Link href={`/companions/${c.user.id}`} className="card block space-y-3 hover:border-brand" data-testid={`companion-${c.user.name}`}>
      <div className="flex items-center gap-3">
        <Avatar name={c.user.name} hue={p.avatarHue} size={56} src={photo} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="flex flex-wrap items-center gap-2">
            <strong className="text-lg [overflow-wrap:normal]">{c.user.name}</strong>
            {c.reviewCount === 0 ? (
              <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-900">{labels.isNew}</span>
            ) : (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">★ {c.rating!.toFixed(1)} · {c.completed}</span>
            )}
            {c.today && <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">{labels.today}</span>}
          </p>
          <p className="text-sm text-brand">✓ {labels.verified}</p>
          <p className="text-sm muted">{p.areas.split(",").slice(0, 2).join(", ")} · {p.languages.split(",").slice(0, 2).join(", ")}</p>
        </div>
        <p className="text-right font-bold">{formatEtb(p.hourlyRate)}<span className="block text-xs font-normal muted">{labels.perHour}</span></p>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => <span key={t} className="rounded-full bg-stone-100 px-2.5 py-1 text-xs">{t}</span>)}
        </div>
      )}
      {(c.reply || c.active) && (
        <p className="flex justify-between gap-2 border-t border-line pt-2 text-xs muted">
          <span>{c.reply ?? ""}</span><span>{c.active ?? ""}</span>
        </p>
      )}
    </Link>
  );
}
