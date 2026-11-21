import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const FLASH_COOKIE = "wedaj_flash";

/**
 * Sends the user back to `path` with an error or notice message. The message travels in a short-lived cookie that only
 * this site can set, never in the address, so nobody can craft a link that shows a fake Wedaj message.
 */
export async function backWith(path: string, kind: "error" | "notice", message: string): Promise<never> {
  (await cookies()).set(FLASH_COOKIE, JSON.stringify({ kind, message: message.slice(0, 400) }), {
    path: "/", maxAge: 20, sameSite: "lax", secure: process.env.NODE_ENV === "production",
  });
  redirect(path);
}

export function str(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/** Only allow same-site relative redirects. */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  return next;
}

export function isRedirect(e: unknown): boolean {
  return typeof e === "object" && e !== null && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT");
}
