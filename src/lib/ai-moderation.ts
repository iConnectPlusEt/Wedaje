// AI moderation of chat messages through the Neon AI Gateway (OpenAI-compatible chat completions).
// It only FLAGS a message for the safety team to review; it never blocks one, so a wrong guess can't stop a real
// conversation. If the gateway is not configured, has no credits, is slow or answers badly, moderation is skipped
// and the message goes through (fail open); the regex contact filter in contact-filter.ts still applies.

export type ModerationResult = { flagged: boolean; labels: string[]; skipped?: string };

export const MODERATION_LABELS = [
  "sexual_request",
  "private_or_hotel_meeting",
  "harassment",
  "pressure_or_coercion",
  "off_platform_contact",
  "payment_outside_app",
] as const;

const SYSTEM_PROMPT = `You moderate chat between two verified strangers who booked a strictly platonic companionship meeting in a public place in Addis Ababa. Messages may be in English or Amharic.
Reply with JSON only, no other text: {"labels": [...]}
Allowed labels: ${MODERATION_LABELS.join(", ")}.
- sexual_request: asks for or hints at sex, physical intimacy, or "extra" services
- private_or_hotel_meeting: proposes meeting at a home, hotel room or other private place, or staying overnight
- harassment: insults, threats, repeated unwanted advances
- pressure_or_coercion: pressure, guilt, or threats to make the other person do something
- off_platform_contact: tries to move the conversation or payment away from the app
- payment_outside_app: asks to pay or be paid outside the app
Use an empty list when the message is a normal polite message about planning the meeting.`;

export function aiGatewayConfigured(): boolean {
  return Boolean(process.env.NEON_AI_GATEWAY_BASE_URL && process.env.NEON_AI_GATEWAY_TOKEN);
}

export function parseLabels(content: string): string[] | null {
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as { labels?: unknown };
    if (!Array.isArray(parsed.labels)) return null;
    return parsed.labels.filter((l): l is string => typeof l === "string" && (MODERATION_LABELS as readonly string[]).includes(l));
  } catch {
    return null;
  }
}

export async function moderateMessage(
  text: string,
  opts: { fetchImpl?: typeof fetch; timeoutMs?: number; model?: string } = {},
): Promise<ModerationResult> {
  if (!aiGatewayConfigured()) return { flagged: false, labels: [], skipped: "gateway not configured" };
  const doFetch = opts.fetchImpl ?? fetch;
  const model = opts.model ?? process.env.AI_MODERATION_MODEL ?? "claude-haiku-4-5";
  try {
    const res = await doFetch(`${process.env.NEON_AI_GATEWAY_BASE_URL}/v1/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 80,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: text.slice(0, 1000) },
        ],
      }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 4000),
    });
    if (!res.ok) return { flagged: false, labels: [], skipped: `gateway answered ${res.status}` };
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const labels = parseLabels(body.choices?.[0]?.message?.content ?? "");
    if (!labels) return { flagged: false, labels: [], skipped: "unreadable answer" };
    return { flagged: labels.length > 0, labels };
  } catch (e) {
    return { flagged: false, labels: [], skipped: e instanceof Error ? e.name : "error" };
  }
}
