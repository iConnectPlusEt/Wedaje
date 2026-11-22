import { ImageResponse } from "next/og";

export const alt = "Wedaj: hire a local friend in Addis, by the hour";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg, #0f766e, #115e59)", color: "white" }}>
        <div style={{ fontSize: 96, fontWeight: 800 }}>Wedaj</div>
        <div style={{ fontSize: 44, marginTop: 16 }}>Hire a local friend in Addis, by the hour</div>
        <div style={{ fontSize: 30, marginTop: 32, color: "#ccfbf1" }}>Tours · English practice · Events · ID-checked · Never dating</div>
      </div>
    ),
    size,
  );
}
