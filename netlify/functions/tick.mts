// Netlify scheduled function: every 5 minutes it asks the app to send safety alerts, missed check-ins and
// meeting reminders, so they go out even when nobody has Wedaj open. The secret is derived from SESSION_SECRET.
import { createHmac } from "node:crypto";

const tick = async () => {
  const site = (process.env.URL || "https://wedaj.netlify.app").replace(/\/$/, "");
  const s = process.env.SESSION_SECRET;
  const master = s && s.length >= 32 ? s : "insecure-development-secret-please-set-SESSION_SECRET"; // same as src/lib/secret-box.ts
  const secret = createHmac("sha256", master).update("wedaj:cron").digest("hex");
  const res = await fetch(`${site}/api/cron/tick`, { method: "POST", headers: { Authorization: `Bearer ${secret}` } });
  console.log("tick", res.status, await res.text().catch(() => ""));
};

export default tick;

export const config = { schedule: "*/5 * * * *" };
