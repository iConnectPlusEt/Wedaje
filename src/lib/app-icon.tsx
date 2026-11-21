import { ImageResponse } from "next/og";

/** The Wedaj app icon: teal square, white "W" and ወዳጅ. `pad` keeps it inside Android's round crop (maskable). */
export function appIcon(size: number, pad = false) {
  const inner = pad ? 0.62 : 0.8;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0f766e" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: size * inner, height: size * inner, color: "white" }}>
          <div style={{ fontSize: size * inner * 0.62, fontWeight: 800, lineHeight: 1 }}>W</div>
          <div style={{ fontSize: size * inner * 0.14, marginTop: size * inner * 0.02, color: "#ccfbf1", letterSpacing: 2 }}>WEDAJ</div>
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
