import type { MetadataRoute } from "next";
import { listCompanions } from "@/lib/companion-list";
import { siteUrl } from "@/lib/site";

const SITE = siteUrl();
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = ["", "/how-it-works", "/companions", "/experiences", "/earn", "/safety", "/about", "/terms", "/privacy", "/contact", "/request", "/verification"];
  const companions = await listCompanions().catch(() => []);
  return [
    ...pages.map((p) => ({ url: `${SITE}${p}`, changeFrequency: "weekly" as const })),
    ...companions.map((c) => ({ url: `${SITE}/companions/${c.user.id}` })),
  ];
}
