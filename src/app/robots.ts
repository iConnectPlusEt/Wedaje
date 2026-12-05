import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

const SITE = siteUrl();

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/dashboard", "/messages", "/bookings", "/profile", "/verify", "/share/", "/checkin"] },
    sitemap: `${SITE}/sitemap.xml`,
  };
}
