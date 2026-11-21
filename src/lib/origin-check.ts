// Blocks form posts and server actions sent from other websites (cross-site request forgery), including the
// `Origin: null` trick. Pure function, unit tested; used by src/middleware.ts.
export function crossSiteBlocked(method: string, origin: string | null, host: string | null): boolean {
  if (["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) return false;
  if (origin === null) return false; // not sent by a browser page (browsers always send Origin on POST)
  if (origin === "null" || !host) return true;
  try {
    return new URL(origin).host.toLowerCase() !== host.toLowerCase();
  } catch {
    return true;
  }
}
