import Link from "next/link";
import type { ListedCompanion } from "@/lib/companion-list";
import { CATEGORIES, isCategory } from "@/lib/constants";
import { letterTint } from "@/components/Logo";
import { TilePhoto } from "@/components/TilePhoto";
import { formatEtb } from "@/lib/pricing";
import { en } from "@/i18n/en";
import { am } from "@/i18n/am";

/** A short label for a tag: "Coffee and conversation" → "Coffee", "City and culture guide" → "City guide". */
function shortLabel(label: string): string {
  const special: Record<string, string> = { "City and culture guide": "City guide", "Event plus-one": "Events", "Language practice": "Language" };
  return special[label] ?? label.split(/ and | or /)[0];
}

/**
 * A photo tile for the 2-column people grid: photo, name and age, area and price, a one-line bio and a few tags.
 * A photo that fails to load or is blank shows the person's initial instead of a black square.
 * When the viewer told us what they like, a short teal reason says why this person fits.
 */
export function PersonTile({ c, photo, lang, reason }: { c: ListedCompanion; photo: string | null; lang: string; reason?: string }) {
  const p = c.profile;
  const area = p.areas.split(",")[0];
  const full = (p.headline || p.bio).trim();
  // Two short lines at most, cut at a word, so no hidden third line sits under the tags.
  const bio = full.length <= 56 ? full : `${full.slice(0, 56).replace(/\s+\S*$/, "")}…`;
  const acts = p.categories.split(",").filter(isCategory).slice(0, 1);
  const interests = p.interests.split(",").map((x) => x.trim()).filter((x) => x && x.length <= 12).slice(0, 1);
  return (
    <Link href={`/companions/${c.user.id}`} className="group block" data-testid={`companion-${c.user.name}`}>
      <div className="tile-frame relative aspect-square w-full overflow-hidden rounded-[20px] bg-soft">
        {photo ? (
          <TilePhoto src={photo} name={c.user.name} tint={letterTint(p.avatarHue)} />
        ) : (
          <div aria-hidden="true" className="flex h-full w-full items-center justify-center font-display text-6xl font-extrabold"
            style={letterTint(p.avatarHue)}>
            {c.user.name.slice(0, 1).toUpperCase()}
          </div>
        )}
        {c.reviewCount > 0 && (
          <span className="absolute left-2 top-2 rounded-full bg-card px-2 py-0.5 text-xs font-semibold shadow-[var(--shadow-card)]">★ {c.rating!.toFixed(1)}</span>
        )}
      </div>
      <div className="space-y-1 px-0.5 pt-2">
        <p className="flex items-center gap-1 font-semibold leading-tight [overflow-wrap:normal]">
          <span className="truncate">{c.user.name}{c.age ? `, ${c.age}` : ""}</span>
          <span className="shrink-0 text-brand" aria-label="ID verified" title="ID verified">✓</span>
        </p>
        {(area || p.hourlyRate > 0) && (
          <p className="flex min-w-0 items-baseline gap-1.5 text-sm text-muted">
            {area && <span className="truncate" data-testid="card-area">{area}</span>}
            {area && p.hourlyRate > 0 && <span aria-hidden="true">·</span>}
            {p.hourlyRate > 0 && (
              <span className="shrink-0 whitespace-nowrap font-semibold text-ink" data-testid="card-price">
                {formatEtb(p.hourlyRate, lang)}<span className="font-medium text-muted">/{(lang === "am" ? am : en)["tile.hr"]}</span>
              </span>
            )}
          </p>
        )}
        {reason && <p className="truncate text-[13px] font-medium text-brand" data-testid="match-reason">{reason}</p>}
        {bio && <p className="text-[13px] leading-snug text-ink/80" data-testid="tile-bio" title={full}>{bio}</p>}
        {/* At most two short tags (one activity, one interest), so they always fit on one line and nothing hides under them. */}
        {(acts.length > 0 || interests.length > 0) && (
          <div className="flex min-w-0 gap-1" data-testid="tile-tags">
            {acts.map((k) => (
              <span key={k} className="min-w-0 truncate whitespace-nowrap rounded-full bg-soft px-2 py-0.5 text-[11px] leading-[18px] text-ink/80">
                {lang === "am" ? CATEGORIES[k].labelAm.split(" ")[0] : shortLabel(CATEGORIES[k].label)}
              </span>
            ))}
            {interests.map((x) => (
              <span key={x} className="min-w-0 truncate whitespace-nowrap rounded-full bg-soft px-2 py-0.5 text-[11px] leading-[18px] text-ink/80">{x}</span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}
