// Native app notifications (Android/iOS) through Firebase Cloud Messaging (HTTP v1).
//
// A Google service-account JSON is needed to send. It is read from FCM_SERVICE_ACCOUNT, or from the
// AppSetting "push.fcm" (encrypted, pasted by an admin at /admin/telegram) — mirroring the Telegram token.
// Until one is set, sending is a no-op: the app still builds and runs, and people can still turn the
// toggle on; their device token is stored and starts receiving once the key is added.
//
// With PUSH_FAKE=true (tests) nothing is sent over the network: pushes are kept in `fakeNativePushes`.
import { createSign } from "node:crypto";
import { getSetting } from "../settings";
import { open } from "../secret-box";

export const fakeNativePushes: { token: string; title: string; body: string; url: string }[] = [];

type ServiceAccount = { project_id: string; client_email: string; private_key: string };
type Result = "sent" | "gone" | "failed";

let accountCache: ServiceAccount | null = null;
let accountChecked = false;
let accessToken: { value: string; expiresAt: number } | null = null;

function parseAccount(raw: string): ServiceAccount | null {
  try {
    const j = JSON.parse(raw) as Partial<ServiceAccount>;
    if (!j.project_id || !j.client_email || !j.private_key) return null;
    // Env-stored JSON often has the newlines in the private key escaped.
    return { project_id: j.project_id, client_email: j.client_email, private_key: j.private_key.replace(/\\n/g, "\n") };
  } catch {
    return null;
  }
}

async function serviceAccount(): Promise<ServiceAccount | null> {
  if (accountChecked) return accountCache;
  accountChecked = true;
  if (process.env.FCM_SERVICE_ACCOUNT) {
    accountCache = parseAccount(process.env.FCM_SERVICE_ACCOUNT);
    if (accountCache) return accountCache;
  }
  const sealed = await getSetting("push.fcm").catch(() => null);
  const json = sealed ? open(sealed) : null;
  accountCache = json ? parseAccount(json) : null;
  return accountCache;
}

/** Clears the cached key and token — call after the admin changes the FCM setting. */
export function resetFcmCache() {
  accountCache = null;
  accountChecked = false;
  accessToken = null;
}

/** Whether native push is configured (a service account is available). */
export async function nativePushReady(): Promise<boolean> {
  if (process.env.PUSH_FAKE === "true") return true;
  return (await serviceAccount()) !== null;
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

/** Mints (and caches) an OAuth2 access token for FCM from the service account. */
async function getAccessToken(acc: ServiceAccount): Promise<string | null> {
  const now = Math.floor(Date.now() / 1000);
  if (accessToken && accessToken.expiresAt > now + 60) return accessToken.value;
  const claims = {
    iss: acc.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  };
  const header = { alg: "RS256", typ: "JWT" };
  const unsigned = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  let signature: string;
  try {
    signature = createSign("RSA-SHA256").update(unsigned).sign(acc.private_key, "base64url");
  } catch {
    return null;
  }
  const assertion = `${unsigned}.${signature}`;
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) return null;
    accessToken = { value: data.access_token, expiresAt: now + (data.expires_in ?? 3600) };
    return data.access_token;
  } catch {
    return null;
  }
}

/** Sends one native push. Returns "gone" when the token is no longer valid (it should be deleted). */
export async function sendNativePush(token: string, msg: { title: string; body: string; url: string }): Promise<Result> {
  if (process.env.PUSH_FAKE === "true") {
    fakeNativePushes.push({ token, ...msg });
    return "sent";
  }
  const acc = await serviceAccount();
  if (!acc) return "failed";
  const access = await getAccessToken(acc);
  if (!access) return "failed";
  const body = {
    message: {
      token,
      notification: { title: msg.title, body: msg.body },
      data: { url: msg.url },
      android: { priority: "HIGH", notification: { channel_id: "wedaj", default_sound: true } },
      apns: { payload: { aps: { sound: "default" } } },
      webpush: { fcm_options: { link: msg.url.startsWith("http") ? msg.url : undefined } },
    },
  };
  try {
    const res = await fetch(`https://fcm.googleapis.com/v1/projects/${acc.project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return "sent";
    // A token that FCM no longer recognises: drop it.
    if (res.status === 404) return "gone";
    if (res.status === 400) {
      const text = await res.text().catch(() => "");
      if (/UNREGISTERED|INVALID_ARGUMENT|registration-token-not-registered/i.test(text)) return "gone";
    }
    return "failed";
  } catch {
    return "failed";
  }
}
