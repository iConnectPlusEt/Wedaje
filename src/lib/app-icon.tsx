import { ImageResponse } from "next/og";
import { BRAND } from "@/components/Logo";

/**
 * The Wedaj app icon: the two-friends mark on Wedaj green.
 * `pad` shrinks the drawing to stay inside Android's round crop (maskable); the green fills the whole square.
 */
export function appIcon(size: number, pad = false) {
  const s = pad ? 0.72 : 1; // share of the square the drawing uses
  const u = (size * s) / 64; // one unit of the 64-unit drawing
  const off = (size - size * s) / 2;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: BRAND.green }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle cx={off + 23 * u} cy={off + 24 * u} r={7 * u} fill={BRAND.sun} />
          <circle cx={off + 41 * u} cy={off + 24 * u} r={7 * u} fill={BRAND.cream} />
          <path d={`M${off + 16 * u} ${off + 38 * u} Q${off + 32 * u} ${off + 54 * u} ${off + 48 * u} ${off + 38 * u}`}
            fill="none" stroke={BRAND.cream} strokeWidth={7 * u} strokeLinecap="round" />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
