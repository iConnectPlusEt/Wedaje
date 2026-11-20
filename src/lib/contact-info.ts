// How people reach the Wedaj team. Set WEDAJ_SUPPORT_PHONE and WEDAJ_TELEGRAM (a username without @)
// in Netlify. Until then the phone falls back to the Wedaj Telebirr number shown for fees.
import { wedajTelebirr } from "./fees";

export function supportPhone(): string {
  return process.env.WEDAJ_SUPPORT_PHONE?.trim() || wedajTelebirr();
}

export function supportTelegram(): string | null {
  const v = process.env.WEDAJ_TELEGRAM?.trim().replace(/^@/, "");
  return v || null;
}

export function siteUrl(): string {
  return (process.env.URL || process.env.SITE_URL || "https://wedaj.netlify.app").replace(/\/$/, "");
}
