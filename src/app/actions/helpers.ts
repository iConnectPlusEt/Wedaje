import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const FLASH_COOKIE = "wedaj_flash";

function fieldForError(message: string): string | undefined {
  const rules: [RegExp, string][] = [
    [/both a photo of your ID|ID photo/i, "idImage"],
    [/selfie/i, "selfie"],
    [/agree to how the safety team checks|tick the box/i, "idConsent"],
    [/agree.*platonic/i, "platonic"],
    [/date of birth|birth date|18 or older/i, "birthDate"],
    [/first name/i, "name"],
    [/current password/i, "current"],
    [/phone or email|mobile number|phone or email/i, "contact"],
    [/password|passphrase/i, "password"],
    [/verification code|setup code|that code/i, "code"],
    [/at least 60 characters|about yourself/i, "bio"],
    [/thing you offer|pick.*activity|choose a service/i, "categories"],
    [/pick your area|pick the area|area and address/i, "areas"],
    [/price per hour|hourly price|set your price/i, "hourlyRate"],
    [/photo of your face|choose a photo/i, "photo"],
    [/place name|name of the place|public meeting place|choose a venue|pick a café/i, "meetingPlace"],
    [/open time|start before its end|choose a time|valid start time/i, "startAt"],
    [/guest.*name/i, "guestName"],
    [/guest.*phone/i, "guestPhone"],
    [/guest.*agree|confirm.*guest/i, "guestOk"],
    [/email address|mobile number|enter an ethiopian mobile/i, "contact"],
    [/account already uses|phone, email or password|current password/i, "contact"],
  ];
  return rules.find(([pattern]) => pattern.test(message))?.[1];
}

/**
 * Sends the user back to `path` with an error or notice message. The message travels in a short-lived cookie that only
 * this site can set, never in the address, so nobody can craft a link that shows a fake Wedaj message.
 */
export async function backWith(path: string, kind: "error" | "notice", message: string): Promise<never> {
  (await cookies()).set(FLASH_COOKIE, JSON.stringify({ kind, message: message.slice(0, 400), ...(kind === "error" ? { field: fieldForError(message) } : {}) }), {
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
