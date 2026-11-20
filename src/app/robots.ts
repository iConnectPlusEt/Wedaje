import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/contact-info";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/dashboard", "/messages", "/profile", "/bookings", "/verify", "/share/", "/checkin/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
