// Saves or removes this installed app's notification token (Firebase Cloud Messaging) for the signed-in person.
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

const Body = z.object({
  token: z.string().min(20).max(500),
  platform: z.enum(["android", "ios"]),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad token" }, { status: 400 });
  const { token, platform } = parsed.data;
  await db.nativePushToken.upsert({
    where: { token },
    create: { userId: user.id, token, platform },
    update: { userId: user.id, platform },
  });
  // Keep the newest 5 devices per person.
  const all = await db.nativePushToken.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { id: true } });
  if (all.length > 5) await db.nativePushToken.deleteMany({ where: { id: { in: all.slice(5).map((s) => s.id) } } });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { token?: string } | null;
  if (body?.token) await db.nativePushToken.deleteMany({ where: { userId: user.id, token: body.token } });
  else await db.nativePushToken.deleteMany({ where: { userId: user.id } });
  return NextResponse.json({ ok: true });
}
