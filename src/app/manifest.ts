import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Wedaj ወዳጅ",
    short_name: "Wedaj",
    description: "Book a verified local for coffee, a city tour, an event or conversation practice in Addis Ababa. Always platonic, always in a public place.",
    id: "/",
    start_url: "/?source=app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#0f766e",
    background_color: "#ffffff",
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
