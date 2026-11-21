import type { MetadataRoute } from "next";

const SITE = process.env.URL ?? "https://wedaj.netlify.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/dashboard", "/messages", "/bookings", "/profile", "/verify", "/share/", "/checkin"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
