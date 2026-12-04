import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Wedaj ወዳጅ",
    short_name: "Wedaj",
    description: "Hire a local friend in Addis Ababa by the hour: tours, English practice, events. ID-checked, always in public places, never dating.",
    id: "/",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#00713e",
    background_color: "#f7f5ec",
    lang: "en",
    categories: ["social", "lifestyle", "travel"],
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Find people", url: "/companions", icons: [{ src: "/icons/192", sizes: "192x192" }] },
      { name: "Messages", url: "/messages", icons: [{ src: "/icons/192", sizes: "192x192" }] },
      { name: "My bookings", url: "/dashboard", icons: [{ src: "/icons/192", sizes: "192x192" }] },
    ],
  };
}
