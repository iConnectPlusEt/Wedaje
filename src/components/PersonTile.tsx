import Link from "next/link";
import type { ListedCompanion } from "@/lib/companion-list";
import { formatEtb } from "@/lib/pricing";

/** A compact photo tile for the 2-column people grid: photo, name and age, area and price. Nothing else. */
export function PersonTile({ c, photo, lang, perHour }: { c: ListedCompanion; photo: string | null; lang: string; perHour: string }) {
  const p = c.profile;
  const area = p.areas.split(",")[0];
  return (
    <Link href={`/companions/${c.user.id}`} className="group block" data-testid={`companion-${c.user.name}`}>
      <div className="relative aspect-square w-full overflow-hidden rounded-[20px] bg-soft">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- private, access-checked image
          <img src={photo} alt={`Photo of ${c.user.name}`} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" data-testid="avatar-photo" loading="lazy" />
        ) : (
          <div aria-hidden="true" className="flex h-full w-full items-center justify-center text-6xl font-semibold text-white"
            style={{ background: `linear-gradient(160deg, hsl(${p.avatarHue} 45% 62%), hsl(${(p.avatarHue + 40) % 360} 45% 45%))` }}>
            {c.user.name.slice(0, 1).toUpperCase()}
          </div>
        )}
        {c.reviewCount > 0 && (
          <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold backdrop-blur">★ {c.rating!.toFixed(1)}</span>
        )}
      </div>
      <div className="px-0.5 pt-2">
        <p className="flex items-center gap-1 font-semibold leading-tight [overflow-wrap:normal]">
          <span className="truncate">{c.user.name}{c.age ? `, ${c.age}` : ""}</span>
          <span className="shrink-0 text-brand" aria-label="ID verified" title="ID verified">✓</span>
        </p>
        <p className="truncate text-sm text-muted" data-testid="card-price">{[area, `${formatEtb(p.hourlyRate, lang)}/${perHour}`].filter(Boolean).join(" · ")}</p>
      </div>
    </Link>
  );
}
