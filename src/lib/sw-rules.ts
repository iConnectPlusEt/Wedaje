// What the app's service worker (public/sw.js) may keep on the phone. Private pages and data are never cached.
// public/sw.js holds a copy of these lists; tests/unit/sw-rules.test.ts checks the two stay the same.
export const NEVER_CACHE = ["/api/", "/admin", "/messages", "/bookings", "/share/", "/profile", "/dashboard", "/verify", "/checkin", "/photo"];
export const CACHE_FIRST = ["/_next/static/", "/icons/"];

export function cacheRule(pathname: string): "never" | "static" | "page" {
  if (NEVER_CACHE.some((p) => pathname === p.replace(/\/$/, "") || pathname.startsWith(p.endsWith("/") ? p : `${p}/`) || pathname === p)) return "never";
  if (CACHE_FIRST.some((p) => pathname.startsWith(p))) return "static";
  return "page";
}
