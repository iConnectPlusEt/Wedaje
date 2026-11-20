import { ImageResponse } from "next/og";

export const alt = "Wedaj: good company in Addis Ababa. ID-verified people, public places only.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#0f766e", color: "white", fontFamily: "sans-serif" }}>
        <div style={{ fontSize: 96, fontWeight: 800 }}>Wedaj</div>
        <div style={{ fontSize: 56, marginTop: 12 }}>Good company in Addis Ababa</div>
        <div style={{ fontSize: 34, marginTop: 36, opacity: 0.9 }}>☕ Coffee · 🗺️ City tours · 🎉 Events · 🤝 Help</div>
        <div style={{ fontSize: 30, marginTop: 24, opacity: 0.85 }}>ID-verified people · Public places only · Strictly platonic</div>
      </div>
    ),
    size,
  );
}
