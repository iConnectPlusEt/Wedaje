import { ImageResponse } from "next/og";

export const alt = "Wedaj: good company in Addis Ababa";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg, #0f766e, #115e59)", color: "white" }}>
        <div style={{ fontSize: 96, fontWeight: 800 }}>Wedaj</div>
        <div style={{ fontSize: 44, marginTop: 16 }}>Good company in Addis Ababa</div>
        <div style={{ fontSize: 30, marginTop: 32, color: "#ccfbf1" }}>Verified locals · Always platonic · Public places</div>
      </div>
    ),
    size,
  );
}
