import Link from "next/link";
import type { ListedCompanion } from "@/lib/companion-list";
import { CATEGORIES, isCategory } from "@/lib/constants";
import { letterTint } from "@/components/Logo";
import { TilePhoto } from "@/components/TilePhoto";
import { formatEtb } from "@/lib/pricing";
import { isAvailabilityFresh, openStarts } from "@/lib/availability";

/** A short label for a tag: "Coffee and conversation" → "Coffee", "City and culture guide" → "City guide". */
function shortLabel(label: string): string {
  const special: Record<string, string> = { "City and culture guide": "City guide", "Event plus-one": "Events", "Language practice": "Language" };
  return special[label] ?? label.split(/ and | or /)[0];
}

/**
 * A photo tile for the 2-column people grid: photo, name and age, area, a one-line bio and a few tags.
 * Tiles fade in one after another (index sets the delay), lift on hover and press in when tapped.
 * A photo that fails to load or is blank shows the person's initial instead of a black square.
 * When the viewer told us what they like, a short teal reason says why this person fits.
 */
export function PersonTile({ c, photo, lang, reason, index = 0 }: { c: ListedCompanion; photo: string | null; lang: string; reason?: string; index?: number }) {
  const p = c.profile;
  const area = p.areas.split(",")[0];
  const full = (p.headline || p.bio).trim();
  // Two short lines at most, cut at a word, so no hidden third line sits under the tags.
  const bio = full.length <= 56 ? full : `${full.slice(0, 56).replace(/\s+\S*$/, "")}…`;
  const acts = p.categories.split(",").filter(isCategory).slice(0, 1);
  const interests = p.interests.split(",").map((x) => x.trim()).filter((x) => x && x.length <= 12).slice(0, 1);
  // New profiles receive default hours; only show a time when the companion has recently confirmed theirs.
  const nextStart = p.slotsSetAt && isAvailabilityFresh(p.slotsSetAt)
    ? openStarts(p.slots, new Date(), 7, 1)[0]?.startAt
    : undefined;
  const nextLabel = nextStart
    ? new Intl.DateTimeFormat(lang === "am" ? "am-ET" : "en-GB", {
        timeZone: "Africa/Addis_Ababa", weekday: "short", hour: "numeric", minute: "2-digit", hour12: true,
      }).format(nextStart)
    : undefined;
  return (
    <Link href={`/companions/${c.user.id}`} className="tile-card group block" style={{ "--i": Math.min(index, 11) } as React.CSSProperties} data-testid={`companion-${c.user.name}`}>
      <div className="tile-frame relative aspect-square w-full overflow-hidden rounded-2xl bg-soft">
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
        {area && <p className="truncate text-sm text-muted" data-testid="card-area">{area}</p>}
        <p className="text-sm font-semibold text-ink" data-testid="card-price">{c.profile.hourlyRate > 0 ? `${formatEtb(c.profile.hourlyRate, lang)} / ${lang === "am" ? "ሰዓት" : "hr"}` : (lang === "am" ? "በፈቃድዎ ይክፈሉ" : "Pay what you want")}</p>
        {nextLabel && <p className="text-xs font-medium text-brand" data-testid="card-next-available">{lang === "am" ? `ቀጣይ፦ ${nextLabel}` : `Next available · ${nextLabel}`}</p>}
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
