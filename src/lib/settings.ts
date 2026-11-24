// Settings saved from the admin pages. Secret ones are encrypted (src/lib/secret-box.ts).
import { db } from "./db";
import { open, seal } from "./secret-box";

export async function getSetting(key: string): Promise<string | null> {
  return (await db.appSetting.findUnique({ where: { key } }))?.value ?? null;
}

export async function setSetting(key: string, value: string | null) {
  if (value === null) {
    await db.appSetting.deleteMany({ where: { key } });
    return;
  }
  await db.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

export type TelegramBot = { token: string; username: string; safetyChatId: string | null };

/** The Telegram bot, once an admin connected it at /admin/telegram. Null until then. */
export async function telegramBot(): Promise<TelegramBot | null> {
  const rows = await db.appSetting.findMany({ where: { key: { in: ["telegram.token", "telegram.username", "telegram.safetyChat"] } } });
  const get = (k: string) => rows.find((r) => r.key === k)?.value ?? null;
  const sealed = get("telegram.token");
  const token = sealed ? open(sealed) : null;
  const username = get("telegram.username");
  if (!token || !username) return null;
  return { token, username, safetyChatId: get("telegram.safetyChat") };
}

export async function saveTelegramBot(token: string, username: string) {
  await setSetting("telegram.token", seal(token));
  await setSetting("telegram.username", username);
}

export async function removeTelegramBot() {
  await db.appSetting.deleteMany({ where: { key: { in: ["telegram.token", "telegram.username", "telegram.safetyChat"] } } });
  await db.user.updateMany({ where: { telegramChatId: { not: null } }, data: { telegramChatId: null } });
}
