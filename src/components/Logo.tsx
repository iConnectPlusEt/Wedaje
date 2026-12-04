/**
 * The Wedaj mark: two friends side by side (one sun-yellow, one cream), joined by one smile.
 * Drawn on a 64-unit square so it scales cleanly from the 16 px browser tab to the 512 px app icon.
 */
export const BRAND = { green: "#0F6B5C", sun: "#F2B33D", cream: "#FBF7F0", buna: "#1B1A17" } as const;

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="18" fill={BRAND.green} />
      <circle cx="23" cy="24" r="6.5" fill={BRAND.sun} />
      <circle cx="41" cy="24" r="6.5" fill={BRAND.cream} />
      <path d="M16 38 Q32 54 48 38" fill="none" stroke={BRAND.cream} strokeWidth="6.5" strokeLinecap="round" />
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
  { background: "#e3efea", color: "#0f6b5c" }, // green
  { background: "#fbebc7", color: "#8a5a00" }, // sun
  { background: "#f6dfd3", color: "#9a3412" }, // clay
  { background: "#e9e2d6", color: "#1b1a17" }, // buna
] as const;
export function letterTint(hue: number) {
  return TINTS[Math.floor(Math.abs(hue) / 7) % TINTS.length];
}
