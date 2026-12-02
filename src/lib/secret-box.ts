// Small helpers built on SESSION_SECRET, so no extra settings are needed on Netlify:
//  - seal/open: AES-256-GCM encryption for secrets stored in the database (the Telegram bot token)
//  - derivedSecret: a stable secret per purpose (Telegram webhook header, the 5-minute cron call)
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

function master(): string {
  const s = process.env.SESSION_SECRET;
  return s && s.length >= 32 ? s : "insecure-development-secret-please-set-SESSION_SECRET";
}

const key = () => createHash("sha256").update(`wedaj-settings:${master()}`).digest();

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function open(sealed: string): string | null {
  try {
    const [v, iv, tag, data] = sealed.split(".");
    if (v !== "v1") return null;
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(data, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** 64 hex characters, the same every time for the same purpose and SESSION_SECRET. */
export function derivedSecret(purpose: string): string {
  return createHmac("sha256", master()).update(`wedaj:${purpose}`).digest("hex");
}

export function sameSecret(given: string | null | undefined, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
