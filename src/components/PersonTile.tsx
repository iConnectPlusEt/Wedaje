import Link from "next/link";
import type { ListedCompanion } from "@/lib/companion-list";
import { CATEGORIES, isCategory } from "@/lib/constants";

/** A short label for a tag: "Coffee and conversation" → "Coffee", "City and culture guide" → "City guide". */
function shortLabel(label: string): string {
  const special: Record<string, string> = { "City and culture guide": "City guide", "Event plus-one": "Events", "Language practice": "Language" };
  return special[label] ?? label.split(/ and | or /)[0];
}

/**
 * A photo tile for the 2-column people grid: photo, name and age, area and price, a one-line bio and a few tags.
 * When the viewer told us what they like, a short teal reason says why this person fits.
 */
export function PersonTile({ c, photo, lang, reason }: { c: ListedCompanion; photo: string | null; lang: string; reason?: string }) {
  const p = c.profile;
  const area = p.areas.split(",")[0];
  const bio = (p.headline || p.bio).trim();
  const acts = p.categories.split(",").filter(isCategory).slice(0, 2);
  const interests = p.interests.split(",").map((x) => x.trim()).filter((x) => x && x.length <= 16).slice(0, 2);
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
      <div className="space-y-1 px-0.5 pt-2">
        <p className="flex items-center gap-1 font-semibold leading-tight [overflow-wrap:normal]">
          <span className="truncate">{c.user.name}{c.age ? `, ${c.age}` : ""}</span>
          <span className="shrink-0 text-brand" aria-label="ID verified" title="ID verified">✓</span>
        </p>
        {area && <p className="truncate text-sm text-muted" data-testid="card-area">{area}</p>}
        {reason && <p className="truncate text-[13px] font-medium text-brand" data-testid="match-reason">{reason}</p>}
        {bio && <p className="line-clamp-2 text-[13px] leading-snug text-ink/80" data-testid="tile-bio">{bio}</p>}
        {/* Tags wrap onto a hidden second line instead of being cut off: whatever fits on one line shows in full. */}
        {(acts.length > 0 || interests.length > 0) && (
          <div className="flex h-[22px] flex-wrap gap-1 overflow-hidden" data-testid="tile-tags">
            {acts.map((k) => (
              <span key={k} className="max-w-full truncate whitespace-nowrap rounded-full bg-soft px-2 py-0.5 text-[11px] leading-[18px] text-ink/80">
                {CATEGORIES[k].icon} {lang === "am" ? CATEGORIES[k].labelAm.split(" ")[0] : shortLabel(CATEGORIES[k].label)}
              </span>
            ))}
            {interests.map((x) => (
              <span key={x} className="max-w-full truncate whitespace-nowrap rounded-full bg-soft px-2 py-0.5 text-[11px] leading-[18px] text-ink/80">{x}</span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
