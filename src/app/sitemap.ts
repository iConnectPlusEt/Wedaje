import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/contact-info";
import { db } from "@/lib/db";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const pages = ["", "/companions", "/experiences", "/earn", "/safety", "/verification", "/terms", "/privacy", "/contact"].map((p) => ({ url: `${base}${p}` }));
  const companions = await db.user
    .findMany({ where: { role: "COMPANION", banned: false, verificationStatus: "APPROVED", profile: { isNot: null } }, select: { id: true, createdAt: true } })
    .catch(() => []);
  return [...pages, ...companions.map((c: { id: string; createdAt: Date }) => ({ url: `${base}/companions/${c.id}`, lastModified: c.createdAt }))];
}
