/**
 * The Wedaj mark: two friends side by side (one sun-yellow, one cream), joined by one smile.
 * Drawn on a 64-unit square so it scales cleanly from the 16 px browser tab to the 512 px app icon.
 */
/** Hex twins of the Hum tokens (mint-deep, pear, fringe, ink, paper) for image routes, which cannot read CSS variables. */
export const BRAND = { green: "#00713e", sun: "#f7d21a", cream: "#fefcf8", buna: "#12161c", paper: "#f7f5ec" } as const;
/** On the page the mark reads the tokens, so it follows the theme. */
const MARK = { green: "var(--color-mint-deep)", sun: "var(--color-accent)", cream: "var(--color-fringe)" } as const;

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="18" fill={MARK.green} />
      <circle cx="23" cy="24" r="6.5" fill={MARK.sun} />
      <circle cx="41" cy="24" r="6.5" fill={MARK.cream} />
      <path d="M16 38 Q32 54 48 38" fill="none" stroke={MARK.cream} strokeWidth="6.5" strokeLinecap="round" />
    </svg>
  );
}

/** Mark plus the lower-case wordmark. In sentences the name is always written "Wedaj". */
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={size} />
      <span className="font-display text-[22px] font-extrabold leading-none tracking-[-0.03em] text-ink">wedaj</span>
    </span>
  );
}

/** Brand tints for a person with no photo: their first letter on one of four warm tints, picked by their stored hue. */
const TINTS = [
  { background: "var(--color-brand-tint)", color: "var(--color-mint-deep)" }, // mint
  { background: "var(--color-signal-tint)", color: "var(--color-signal-ink)" }, // pear
  { background: "color-mix(in oklab, var(--color-accent-3) 22%, var(--color-paper))", color: "color-mix(in oklab, var(--color-accent-3) 55%, var(--color-ink))" }, // coral
  { background: "var(--color-sugar)", color: "var(--color-accent-2)" }, // sugar paper
] as const;
export function letterTint(hue: number) {
  return TINTS[Math.floor(Math.abs(hue) / 7) % TINTS.length];
}
