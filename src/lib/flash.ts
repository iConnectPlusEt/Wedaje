// One-line messages ("Saved.", "Pick your area.") travel in the URL after a form is sent.
// Anyone can put text in a URL, so a crafted link could show "Your account is suspended, call 09…"
// styled as an official Wedaj message (OWASP "content spoofing"). To stop that, every message
// the server sends is signed with the session secret, and the page only shows messages whose
// signature checks out. Unsigned or edited text in the URL is ignored.
import { createHmac, timingSafeEqual } from "node:crypto";

const SEP = "~";

function secret(): string {
  const s = process.env.SESSION_SECRET;
  return s && s.length >= 32 ? s : "insecure-development-secret-please-set-SESSION_SECRET";
}

function mac(message: string): string {
  return createHmac("sha256", secret()).update(message).digest("base64url").slice(0, 22);
}

/** Message plus its signature, ready to put in a URL. */
export function signFlash(message: string): string {
  return `${message}${SEP}${mac(message)}`;
}

/** The message if it was signed by this server, otherwise undefined. */
export function readFlash(value: string | string[] | undefined | null): string | undefined {
  if (typeof value !== "string" || !value) return undefined;
  const i = value.lastIndexOf(SEP);
  if (i <= 0) return undefined;
  const message = value.slice(0, i);
  const given = Buffer.from(value.slice(i + 1));
  const expected = Buffer.from(mac(message));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return undefined;
  return message;
}
