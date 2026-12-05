// The site's public address, wherever it is hosted. SITE_URL wins; then the host's own variable
// (Netlify sets URL, Vercel sets VERCEL_PROJECT_PRODUCTION_URL without the scheme); then the default.
export const DEFAULT_SITE = "https://wedaj.vercel.app";

export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  const vercel = env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "";
  return (env.SITE_URL || env.URL || vercel || DEFAULT_SITE).replace(/\/$/, "");
}

/** True when the host told us its address, so links in messages and webhooks can use it. */
export function siteUrlIsKnown(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.SITE_URL || env.URL || env.VERCEL_PROJECT_PRODUCTION_URL);
}
