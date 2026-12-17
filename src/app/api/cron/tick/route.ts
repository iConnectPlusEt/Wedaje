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
  await sweepMissedCheckins();
  const sent = await sendPending();
  const guestPhonesCleared = await purgeGuestPhones();
  const productEventsPurged = await purgeOldProductEvents().catch(() => 0);
  return NextResponse.json({ ok: true, ...sent, guestPhonesCleared, productEventsPurged });
}
