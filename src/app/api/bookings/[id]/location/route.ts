import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { BookingError } from "@/lib/bookings";
import { saveLocation, stopSharing } from "@/lib/live-location";

// The phone sends its location here about once a minute while the person has live sharing on.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { lat?: unknown; lng?: unknown; accuracy?: unknown };
  try {
    const p = await saveLocation(user, id, body);
    return NextResponse.json({ ok: true, at: p.at });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  await stopSharing(user, id);
  return NextResponse.json({ ok: true });
}
