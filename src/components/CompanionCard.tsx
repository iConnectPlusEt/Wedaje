import Link from "next/link";
import { CATEGORIES, isCategory } from "@/lib/constants";
import type { ListedCompanion } from "@/lib/companion-list";
import { formatEtb } from "@/lib/pricing";
import { letterTint } from "@/components/Logo";
import { Icon } from "@/components/Icon";

/** Full-width photo card: big photo with badges, then name and age, area, headline, activities and price. */
export function CompanionCard({ c, photo, lang, labels }: {
  c: ListedCompanion;
  photo: string | null;
  lang: string;
  labels: { verified: string; perHour: string; joined: string; today: string; photos?: string };
}) {
  const p = c.profile;
  const cats = p.categories.split(",").filter(isCategory);
  const hue = p.avatarHue;
  return (
    <Link href={`/companions/${c.user.id}`} prefetch={false} className="group block overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition hover:shadow-md" data-testid={`companion-${c.user.name}`} data-analytics-event="companion_card">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-soft">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- private, access-checked image; next/image would cache it publicly
          <img src={photo} alt={`Photo of ${c.user.name}`} className="h-full w-full object-cover " data-testid="avatar-photo" loading="lazy" />
        ) : (
          <div aria-hidden="true" className="flex h-full w-full items-center justify-center font-display text-7xl font-extrabold"
            style={letterTint(hue)}>
            {c.user.name.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {c.reviewCount > 0 && <span className="pill bg-white text-ink shadow-sm">★ {c.rating!.toFixed(1)} · {c.completed}</span>}
          {c.today && <span className="pill bg-brand text-white shadow-sm">{labels.today}</span>}
        </div>
        {c.photos > 1 && <span className="pill absolute bottom-3 right-3 bg-ink/70 text-white"><Icon name="camera" size={14} />{c.photos} {labels.photos ?? "photos"}</span>}
      </div>
      <div className="space-y-1 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <strong className="text-lg [overflow-wrap:normal]">{c.user.name}{c.age ? `, ${c.age}` : ""}</strong>
          <span className="shrink-0 font-bold" data-testid="card-price">{formatEtb(p.hourlyRate, lang)} <span className="text-sm font-normal text-muted">/ {labels.perHour}</span></span>
        </div>
        <p className="text-sm text-muted">{[p.occupation, p.areas.split(",").slice(0, 2).join(", ")].filter(Boolean).join(" · ")}</p>
        {p.headline && <p className="text-sm font-medium" data-testid="card-headline">{p.headline}</p>}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {cats.slice(0, 3).map((k) => (
            <span key={k} className="rounded-full bg-soft px-2.5 py-1 text-xs">{lang === "am" ? CATEGORIES[k].labelAm : CATEGORIES[k].label}</span>
          ))}
          {cats.length > 3 && <span className="text-xs text-muted">+{cats.length - 3}</span>}
        </div>
        <p className="pt-1 text-xs text-brand" data-testid="card-trust">
          ✓ {labels.verified}
          <span className="text-muted"> · {labels.joined} {c.user.createdAt.toLocaleDateString(lang === "am" ? "am-ET" : "en-GB", { month: "short", year: "numeric", timeZone: "Africa/Addis_Ababa" })}</span>
          {p.languages && <span className="text-muted"> · {p.languages.split(",").slice(0, 3).join(", ")}</span>}
        </p>
      </div>
    </Link>
  );
}
