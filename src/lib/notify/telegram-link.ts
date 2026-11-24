// Linking a Wedaj account to Telegram: the person opens t.me/<bot>?start=<code> and taps Start.
// Telegram then sends "/start <code>" to our webhook, and we remember that chat for their alerts.
import { randomBytes } from "node:crypto";
import { db } from "../db";
import { isAdmin } from "../admin-access";
import { setSetting, telegramBot } from "../settings";
import { tgCall } from "../adapters/telegram";
import { derivedSecret } from "../secret-box";

export const webhookSecret = () => derivedSecret("telegram-webhook");

export async function telegramLinkFor(userId: string): Promise<string | null> {
  const bot = await telegramBot();
  if (!bot) return null;
  const code = randomBytes(12).toString("base64url").replace(/[^A-Za-z0-9]/g, "x").slice(0, 16);
  await db.user.update({ where: { id: userId }, data: { telegramLinkCode: code } });
  return `https://t.me/${bot.username}?start=${code}`;
}

type Update = {
  message?: {
    text?: string;
    chat: { id: number; type: string; title?: string };
    from?: { id: number; first_name?: string };
  };
};

/** Handles one update from Telegram. Returns what was done (for tests and the log). */
export async function handleTelegramUpdate(update: Update): Promise<string> {
  const m = update.message;
  if (!m?.text) return "ignored";
  const bot = await telegramBot();
  if (!bot) return "no-bot";
  const [cmdRaw, arg] = m.text.trim().split(/\s+/, 2);
  const cmd = cmdRaw.split("@")[0].toLowerCase();
  const chatId = String(m.chat.id);
  const reply = (text: string) => tgCall(bot.token, "sendMessage", { chat_id: chatId, text });

  // A group: only the safety-team group can be set up, by an admin who already linked their own Telegram.
  if (m.chat.type !== "private") {
    if (cmd === "/start" && arg === "safety") {
      const admin = m.from ? await db.user.findFirst({ where: { telegramChatId: String(m.from.id) } }) : null;
      if (!admin || !isAdmin(admin)) {
        await reply("Only the Wedaj safety team can use this bot in a group.");
        return "group-refused";
      }
      await setSetting("telegram.safetyChat", chatId);
      await reply("✅ This group now gets Wedaj safety alerts (SOS, \"I need to leave\" and missed check-ins).");
      return "group-linked";
    }
    return "ignored";
  }

  if (cmd === "/start" && arg) {
    const user = await db.user.findUnique({ where: { telegramLinkCode: arg } });
    if (!user || user.banned) {
      await reply("This link has expired. Open Wedaj, go to your profile and tap \"Get alerts on Telegram\" again.");
      return "bad-code";
    }
    // One Telegram chat belongs to one Wedaj account.
    await db.user.updateMany({ where: { telegramChatId: chatId, id: { not: user.id } }, data: { telegramChatId: null } });
    await db.user.update({ where: { id: user.id }, data: { telegramChatId: chatId, telegramLinkCode: null } });
    await reply(user.language === "am"
      ? `✅ ተገናኝቷል፣ ${user.name.split(" ")[0]}። የቀጠሮ፣ የመልእክት እና የማስታወሻ መልእክቶች እዚህ ይደርስዎታል። ለማቆም /stop ይላኩ።`
      : `✅ Connected, ${user.name.split(" ")[0]}. You'll get Wedaj bookings, messages and reminders here.${isAdmin(user) ? " Safety alerts too." : ""} Send /stop to turn this off.`);
    return "linked";
  }
  if (cmd === "/stop") {
    await db.user.updateMany({ where: { telegramChatId: chatId }, data: { telegramChatId: null } });
    await reply("Done. Wedaj won't send you messages here any more. You can connect again from your Wedaj profile.");
    return "unlinked";
  }
  await reply("Hi! This is the Wedaj alerts bot. To connect, open Wedaj, go to your profile and tap \"Get alerts on Telegram\".");
  return "help";
}

/** Connects the bot: checks the token with Telegram and points its webhook at this site. */
export async function connectBot(token: string, site: string): Promise<{ ok: true; username: string } | { ok: false; error: string }> {
  const me = await tgCall<{ username: string }>(token, "getMe");
  if (!me.ok || !me.result?.username) return { ok: false, error: "Telegram didn't accept this token. Copy it again from @BotFather." };
  const hook = await tgCall(token, "setWebhook", {
    url: `${site}/api/telegram/webhook`,
    secret_token: webhookSecret(),
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });
  if (!hook.ok) return { ok: false, error: `Telegram couldn't reach this site: ${hook.description ?? "unknown error"}` };
  await tgCall(token, "setMyCommands", { commands: [{ command: "stop", description: "Stop Wedaj alerts" }] });
  return { ok: true, username: me.result.username };
}
