import { ImageResponse } from "next/og";
import { BRAND } from "@/components/Logo";

export const alt = "Wedaj: hire a local friend in Addis, by the hour";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The picture shown when someone shares a Wedaj link: cream card, the mark, the name and one promise. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: BRAND.paper, color: BRAND.buna }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <svg width="128" height="128" viewBox="0 0 64 64">
            <rect width="64" height="64" rx="18" fill={BRAND.green} />
            <circle cx="23" cy="24" r="6.5" fill={BRAND.sun} />
            <circle cx="41" cy="24" r="6.5" fill={BRAND.cream} />
            <path d="M16 38 Q32 54 48 38" fill="none" stroke={BRAND.cream} strokeWidth="6.5" strokeLinecap="round" />
          </svg>
          <div style={{ fontSize: 120, fontWeight: 800, letterSpacing: -5 }}>wedaj</div>
        </div>
        <div style={{ fontSize: 54, fontWeight: 700, marginTop: 40, letterSpacing: -1 }}>Meet a local friend in Addis</div>
        <div style={{ display: "flex", fontSize: 30, marginTop: 24, color: BRAND.green, fontWeight: 600 }}>ID-checked · Public places · SOS on every meeting · Never dating</div>
      </div>
    ),
    size,
  );
}
