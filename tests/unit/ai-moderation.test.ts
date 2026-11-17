import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { moderateMessage, parseLabels } from "@/lib/ai-moderation";

const reply = (content: string, status = 200) =>
  (async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status })) as unknown as typeof fetch;

describe("AI moderation", () => {
  const saved = { base: process.env.NEON_AI_GATEWAY_BASE_URL, token: process.env.NEON_AI_GATEWAY_TOKEN };
  beforeEach(() => {
    process.env.NEON_AI_GATEWAY_BASE_URL = "https://gateway.example";
    process.env.NEON_AI_GATEWAY_TOKEN = "test-token";
  });
  afterEach(() => {
    process.env.NEON_AI_GATEWAY_BASE_URL = saved.base;
    process.env.NEON_AI_GATEWAY_TOKEN = saved.token;
  });

  it("parses labels and drops unknown ones", () => {
    expect(parseLabels('{"labels":["sexual_request","made_up"]}')).toEqual(["sexual_request"]);
    expect(parseLabels('Sure! {"labels": []} done')).toEqual([]);
    expect(parseLabels("not json")).toBeNull();
    expect(parseLabels('{"labels":"x"}')).toBeNull();
  });

  it("flags a message the model labels", async () => {
    const r = await moderateMessage("come alone", { fetchImpl: reply('{"labels":["pressure_or_coercion"]}') });
    expect(r).toEqual({ flagged: true, labels: ["pressure_or_coercion"] });
  });

  it("does not flag a normal message", async () => {
    expect((await moderateMessage("see you at 3", { fetchImpl: reply('{"labels":[]}') })).flagged).toBe(false);
  });

  it("sends the token and the message to the gateway's chat completions route", async () => {
    let seen: { url: string; auth: string | null; body: { messages: { content: string }[] } } | undefined;
    const spy = (async (url: string, init: RequestInit) => {
      seen = { url, auth: new Headers(init.headers).get("authorization"), body: JSON.parse(String(init.body)) };
      return new Response(JSON.stringify({ choices: [{ message: { content: '{"labels":[]}' } }] }));
    }) as unknown as typeof fetch;
    await moderateMessage("hello there", { fetchImpl: spy });
    expect(seen?.url).toBe("https://gateway.example/v1/chat/completions");
    expect(seen?.auth).toBe("Bearer test-token");
    expect(seen?.body.messages.at(-1)?.content).toBe("hello there");
  });

  it("fails open when the gateway refuses (for example no credits)", async () => {
    const r = await moderateMessage("anything", { fetchImpl: reply("{}", 403) });
    expect(r.flagged).toBe(false);
    expect(r.skipped).toBe("gateway answered 403");
  });

  it("fails open on garbage answers and on network errors", async () => {
    expect((await moderateMessage("x", { fetchImpl: reply("I cannot help") })).skipped).toBe("unreadable answer");
    const boom = (async () => {
      throw new Error("network down");
    }) as unknown as typeof fetch;
    const r = await moderateMessage("x", { fetchImpl: boom });
    expect(r.flagged).toBe(false);
    expect(r.skipped).toBe("Error");
  });

  it("is skipped without gateway settings", async () => {
    delete process.env.NEON_AI_GATEWAY_TOKEN;
    expect((await moderateMessage("x")).skipped).toBe("gateway not configured");
  });
});
