// Wedaj's picture: a coffee ceremony on the hills of Addis. A clay jebena and three sini on a low rekebot,
// fresh grass on the ground, incense and steam rising. Drawn in the app's own paper, hill, kraft and pear colours.
// Plain SVG (no library, a few KB) so it costs nothing on a slow phone connection. Steam drifts unless motion is reduced.

const GRASS = Array.from({ length: 26 }, (_, i) => {
  let s = (i + 3) * 16807 % 2147483647; // seeded, so server and browser draw the same blades
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return { x: 96 + i * 11 + r() * 6, h: 5 + r() * 7, lean: (r() - 0.5) * 8 };
});

export function CoffeeScene({ label, className = "" }: { label: string; className?: string }) {
  return (
    <svg viewBox="0 0 480 200" preserveAspectRatio="xMidYMax slice" role="img" aria-label={label} className={`coffee-scene ${className}`} data-testid="coffee-scene">
      <defs>
        <linearGradient id="cs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-sugar)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--color-paper)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="cs-clay" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--color-ink-2)" />
          <stop offset="1" stopColor="var(--color-ink)" />
        </linearGradient>
      </defs>
      <rect width="480" height="200" fill="url(#cs-sky)" />
      <circle cx="384" cy="82" r="34" fill="var(--color-accent)" />

      {/* Far hills, with a few city blocks on the ridge */}
      <path d="M0 122 C60 94 120 98 182 112 S302 88 362 104 S452 96 480 104 V200 H0Z" fill="var(--color-hill-1)" />
      <g fill="var(--color-paper-3)">
        <rect x="64" y="98" width="10" height="18" rx="1" />
        <rect x="78" y="90" width="13" height="26" rx="1" />
        <rect x="95" y="80" width="9" height="36" rx="1" />
        <rect x="108" y="96" width="12" height="20" rx="1" />
        <rect x="124" y="102" width="8" height="14" rx="1" />
        <path d="M99.5 80 V70" stroke="var(--color-paper-3)" strokeWidth="1.5" />
      </g>
      {/* Near hill */}
      <path d="M0 152 C82 130 170 136 242 148 S402 130 480 142 V200 H0Z" fill="var(--color-hill-2)" />

      {/* Fresh grass on the ground, as at every buna */}
      <g stroke="var(--color-leaf)" strokeWidth="1.6" strokeLinecap="round" fill="none">
        {GRASS.map((g, i) => <path key={i} d={`M${g.x.toFixed(1)} 194 q${(g.lean / 2).toFixed(1)} ${(-g.h / 2).toFixed(1)} ${g.lean.toFixed(1)} ${(-g.h).toFixed(1)}`} />)}
      </g>

      {/* Incense burner and its smoke */}
      <path d="M134 176 h22 l-3 12 h-16z" fill="var(--color-kraft)" />
      <rect x="132" y="173" width="26" height="4" rx="2" fill="color-mix(in oklab, var(--color-kraft) 70%, var(--color-ink))" />
      <path className="cs-steam" style={{ animationDelay: "-1.2s" }} d="M145 170 c-7 -9 7 -15 0 -25 s7 -15 0 -26" />

      {/* Shadow and rekebot (low table) */}
      <ellipse cx="258" cy="190" rx="92" ry="5" fill="var(--color-ink)" opacity="0.12" />
      <rect x="186" y="160" width="144" height="26" rx="3" fill="color-mix(in oklab, var(--color-kraft) 82%, var(--color-ink))" />
      <rect x="178" y="152" width="160" height="10" rx="3" fill="var(--color-kraft)" />
      <path d="M182 154 h152" stroke="var(--color-sand)" strokeWidth="1.5" strokeLinecap="round" />

      {/* Three sini with coffee */}
      {[202, 228, 254].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 139 h17 l-3 13 h-11z`} fill="var(--color-card)" />
          <path d={`M${x + 0.8} 143 h15.4`} stroke={i === 1 ? "var(--color-mint-deep)" : "var(--color-accent-3)"} strokeWidth="2.4" />
          <ellipse cx={x + 8.5} cy="139" rx="8.5" ry="2" fill="color-mix(in oklab, var(--color-kraft) 45%, var(--color-ink))" />
          <path className="cs-steam" style={{ animationDelay: `${-i * 0.9}s` }} d={`M${x + 8} 134 c-6 -8 6 -13 0 -21 s6 -13 0 -19`} />
        </g>
      ))}

      {/* The jebena: round clay body, tall neck, spout and handle */}
      <ellipse cx="300" cy="150" rx="13" ry="3" fill="var(--color-ink)" />
      <path d="M282 124 C270 116 264 106 261 98" stroke="url(#cs-clay)" strokeWidth="5.5" strokeLinecap="round" fill="none" />
      <circle cx="300" cy="129" r="21" fill="url(#cs-clay)" />
      <path d="M292 112 C293 100 294 92 294 84 H306 C306 92 307 100 308 112 Z" fill="url(#cs-clay)" />
      <rect x="291" y="79" width="18" height="6" rx="2.5" fill="var(--color-ink-2)" />
      <path d="M306 90 C324 90 328 108 318 122" stroke="var(--color-ink-2)" strokeWidth="4.5" strokeLinecap="round" fill="none" />
      <path d="M286 122 A16 16 0 0 1 296 112" stroke="var(--color-fringe)" strokeOpacity="0.45" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M286 133 h28" stroke="var(--color-accent)" strokeWidth="2" strokeOpacity="0.8" strokeLinecap="round" />
      <path className="cs-steam" style={{ animationDelay: "-2s" }} d="M259 94 c-6 -8 6 -13 0 -21 s6 -13 0 -19" />
    </svg>
  );
}
