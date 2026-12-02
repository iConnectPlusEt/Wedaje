// Telegram sends bot updates here. Only Telegram knows the secret header (set by connectBot).
import { NextResponse } from "next/server";
import { sameSecret } from "@/lib/secret-box";
import { handleTelegramUpdate, webhookSecret } from "@/lib/notify/telegram-link";

export async function POST(req: Request) {
  if (!sameSecret(req.headers.get("x-telegram-bot-api-secret-token"), webhookSecret())) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const update = await req.json().catch(() => null);
  if (update) await handleTelegramUpdate(update).catch(() => "error");
  return NextResponse.json({ ok: true });
}
