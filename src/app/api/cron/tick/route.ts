// Called every 5 minutes: by the GitHub Actions workflow (.github/workflows/tick.yml, signed GitHub token) on Vercel,
// or by the Netlify scheduled function (netlify/functions/tick.mts, secret derived from SESSION_SECRET):
// missed check-ins, expired requests, alerts nobody was told about yet and the 1-hour reminders.
import { NextResponse } from "next/server";
import { sweepMissedCheckins } from "@/lib/bookings";
import { sendPending } from "@/lib/notify";
import { purgeGuestPhones } from "@/lib/guests";
import { derivedSecret, sameSecret } from "@/lib/secret-box";
import { isGithubTickToken } from "@/lib/github-oidc";
import { purgeOldProductEvents } from "@/lib/product-analytics";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!sameSecret(given, derivedSecret("cron")) && !(await isGithubTickToken(given))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const failures: string[] = [];
  let sent: Awaited<ReturnType<typeof sendPending>> = { alerts: 0, reminders: 0 };
  let guestPhonesCleared = 0;
  let productEventsPurged = 0;
  const run = async (name: string, task: () => Promise<void>) => {
    try { await task(); }
    catch (error) {
      failures.push(name);
      console.error(`[cron] ${name} failed`, error);
    }
  };

  // Keep each task isolated: one cleanup/provider failure must not prevent safety
  // alerts, reminders, or the other retention jobs from running this cycle.
  await run("booking-safety", async () => { await sweepMissedCheckins(); });
  await run("notifications", async () => { sent = await sendPending(); });
  await run("guest-phone-cleanup", async () => { guestPhonesCleared = await purgeGuestPhones(); });
  await run("analytics-cleanup", async () => { productEventsPurged = await purgeOldProductEvents(); });

  return NextResponse.json(
    { ok: failures.length === 0, ...sent, guestPhonesCleared, productEventsPurged, failures },
    { status: failures.length === 0 ? 200 : 500 },
  );
}
