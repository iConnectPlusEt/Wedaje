// Telegram Bot API. With TELEGRAM_FAKE=true (tests) nothing leaves the server: calls are kept in `fakeOutbox`.
export type TgResult<T = unknown> = { ok: boolean; result?: T; description?: string };

export const fakeOutbox: { method: string; body: Record<string, unknown> }[] = [];
const fake = () => process.env.TELEGRAM_FAKE === "true";

export async function tgCall<T = unknown>(token: string, method: string, body: Record<string, unknown> = {}): Promise<TgResult<T>> {
  if (fake()) {
    fakeOutbox.push({ method, body });
    if (method === "getMe") {
      return token.startsWith("99999:") ? { ok: false, description: "Unauthorized" } : ({ ok: true, result: { username: "wedaj_test_bot" } } as TgResult<T>);
    }
    return { ok: true, result: true as T };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    return (await res.json()) as TgResult<T>;
  } catch (e) {
    return { ok: false, description: e instanceof Error ? e.message : "network error" };
  }
}

/** A Telegram bot token looks like 123456789:AA… (digits, a colon, then 30+ letters, digits, _ or -). */
export function looksLikeBotToken(raw: string): boolean {
  return /^\d{5,15}:[A-Za-z0-9_-]{30,}$/.test(raw.trim());
}
