// Phone notifications (Web Push). The VAPID key pair is made by the app the first time it is needed and kept
// encrypted in the database (or taken from VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY if those are set).
// With PUSH_FAKE=true (tests) nothing is sent: pushes are kept in `fakePushes`.
import webpush from "web-push";
import { db } from "../db";
import { open, seal } from "../secret-box";

export const fakePushes: { endpoint: string; payload: string }[] = [];
const FAKE_KEY = "BFakeKeyForTestsOnly000000000000000000000000000000000000000000000000000000000000000000";
type Keys = { publicKey: string; privateKey: string };
let cached: Keys | null = null;

async function keys(): Promise<Keys | null> {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  if (cached) return cached;
  try {
    const read = async () => {
      const row = await db.appSetting.findUnique({ where: { key: "push.vapid" } });
      const json = row ? open(row.value) : null;
      return json ? (JSON.parse(json) as Keys) : null;
    };
    let k = await read();
    if (!k) {
      const made = webpush.generateVAPIDKeys();
      // If two servers race, the first one wins and both use its keys.
      await db.appSetting.create({ data: { key: "push.vapid", value: seal(JSON.stringify(made)) } }).catch(() => {});
      k = await read();
    }
    cached = k;
    return k;
  } catch {
    return null;
  }
}

export async function pushPublicKey(): Promise<string | null> {
  if (process.env.PUSH_FAKE === "true") return FAKE_KEY;
  return (await keys())?.publicKey ?? null;
}

/** Sends one push. Returns "gone" when the phone unsubscribed (the subscription should be deleted). */
export async function sendPush(sub: { endpoint: string; p256dh: string; auth: string }, payload: string): Promise<"sent" | "gone" | "failed"> {
  if (process.env.PUSH_FAKE === "true") {
    fakePushes.push({ endpoint: sub.endpoint, payload });
    return "sent";
  }
  const k = await keys();
  if (!k) return "failed";
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      payload,
      { TTL: 60 * 60 * 6, urgency: "high", timeout: 8000, vapidDetails: { subject: process.env.URL || "https://wedaj.netlify.app", publicKey: k.publicKey, privateKey: k.privateKey } },
    );
    return "sent";
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode;
    return code === 404 || code === 410 ? "gone" : "failed";
  }
}
