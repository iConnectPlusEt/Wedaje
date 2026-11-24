// Called every 5 minutes by the Netlify scheduled function (netlify/functions/tick.mts):
// missed check-ins, expired requests, alerts nobody was told about yet and the 1-hour reminders.
import { NextResponse } from "next/server";
import { sweepMissedCheckins } from "@/lib/bookings";
import { sendPending } from "@/lib/notify";
import { derivedSecret, sameSecret } from "@/lib/secret-box";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const given = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!sameSecret(given, derivedSecret("cron"))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  await sweepMissedCheckins();
  const sent = await sendPending();
  return NextResponse.json({ ok: true, ...sent });
}
