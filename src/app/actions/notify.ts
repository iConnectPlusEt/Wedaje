"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { audit, requireAdmin, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { looksLikeBotToken } from "@/lib/adapters/telegram";
import { removeTelegramBot, saveTelegramBot, setSetting } from "@/lib/settings";
import { seal } from "@/lib/secret-box";
import { resetFcmCache } from "@/lib/adapters/nativepush";
import { connectBot, telegramLinkFor } from "@/lib/notify/telegram-link";
import { sendToTeam, siteUrl } from "@/lib/notify";
import { safetyText } from "@/lib/notify/texts";
import { backWith, safeNext, str } from "./helpers";
import { siteUrlIsKnown } from "@/lib/site";

/** Opens the Wedaj bot in Telegram with a one-time code; tapping Start there connects the account. */
export async function connectTelegramAction(form: FormData) {
  const user = await requireUser("/profile");
  const link = await telegramLinkFor(user.id);
  if (!link) return backWith(safeNext(str(form, "back"), "/profile"), "error", "Telegram alerts aren't set up yet. Please try again later.");
  redirect(link);
}

export async function disconnectTelegramAction(form: FormData) {
  const user = await requireUser("/profile");
  await db.user.update({ where: { id: user.id }, data: { telegramChatId: null, telegramLinkCode: null } });
  return backWith(safeNext(str(form, "back"), "/profile"), "notice", "Telegram alerts are off.");
}

/** The public address Telegram should call: the address the host gave us, else the address in the browser. */
async function publicSite(): Promise<string> {
  if (siteUrlIsKnown()) return siteUrl();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return host ? `${h.get("x-forwarded-proto") ?? "https"}://${host}` : siteUrl();
}

export async function saveTelegramBotAction(form: FormData) {
  const admin = await requireAdmin();
  const token = str(form, "token");
  if (!looksLikeBotToken(token)) return backWith("/admin/telegram", "error", "That doesn't look like a bot token. It looks like 123456789:AAE… (copy it from @BotFather).");
  const r = await connectBot(token, await publicSite());
  if (!r.ok) return backWith("/admin/telegram", "error", r.error);
  await saveTelegramBot(token, r.username);
  await audit(admin.id, "telegram.connect", `@${r.username}`);
  return backWith("/admin/telegram", "notice", `Connected @${r.username}. Now tap "Get alerts on Telegram" below.`);
}

export async function removeTelegramBotAction() {
  const admin = await requireAdmin();
  await removeTelegramBot();
  await audit(admin.id, "telegram.remove", "bot");
  return backWith("/admin/telegram", "notice", "The Telegram bot was removed. Nobody gets Telegram alerts until you connect one again.");
}

/** Stores the Firebase service-account JSON (encrypted) so the installed apps can receive push. */
export async function saveFcmAction(form: FormData) {
  const admin = await requireAdmin();
  const raw = str(form, "fcm").trim();
  let parsed: { project_id?: string; client_email?: string; private_key?: string };
  try {
    parsed = JSON.parse(raw);
  } catch {
    return backWith("/admin/telegram", "error", "That isn't valid JSON. Paste the whole service-account file from Firebase (Project settings → Service accounts → Generate new private key).");
  }
  if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
    return backWith("/admin/telegram", "error", "That JSON is missing project_id, client_email or private_key. Use the service-account key file, not the google-services.json.");
  }
  await setSetting("push.fcm", seal(raw));
  resetFcmCache();
  await audit(admin.id, "push.fcm.save", parsed.project_id);
  return backWith("/admin/telegram", "notice", `App push is on (Firebase project ${parsed.project_id}). Installed apps that turned notifications on will now receive them.`);
}

export async function removeFcmAction() {
  const admin = await requireAdmin();
  await setSetting("push.fcm", null);
  resetFcmCache();
  await audit(admin.id, "push.fcm.remove", "fcm");
  return backWith("/admin/telegram", "notice", "App push (Firebase) was removed. Installed apps won't get notifications until you add the key again.");
}

export async function testAlertAction() {
  const admin = await requireAdmin();
  const text = safetyText({ type: "TEST", raisedBy: admin.name, adminUrl: `${siteUrl()}/admin` });
  const r = await sendToTeam(text, "test-alert");
  await audit(admin.id, "telegram.test", `tg=${r.telegram} push=${r.push} native=${r.native}`);
  const phones = r.push + r.native;
  const where = [r.telegram ? `${r.telegram} on Telegram` : null, phones ? `${phones} phone notification${phones > 1 ? "s" : ""}` : null].filter(Boolean).join(" and ");
  return backWith("/admin/telegram", r.telegram + phones > 0 ? "notice" : "error",
    where ? `Test alert sent: ${where}.` : "Nobody got it yet. Connect your Telegram or turn on phone notifications first.");
}
