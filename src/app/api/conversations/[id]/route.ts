import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadConversationFor, markRead, MessageError, MessageWarning, sendDirectMessage } from "@/lib/messages";

// The chat screen reads new messages every few seconds and sends through here. Only the two people can use it.
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    await loadConversationFor(user, id);
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const after = new URL(req.url).searchParams.get("after");
  const messages = await db.directMessage.findMany({
    where: { conversationId: id, ...(after ? { createdAt: { gt: new Date(after) } } : {}) },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: { id: true, senderId: true, text: true, createdAt: true },
  });
  if (messages.length) await markRead(user, id);
  return NextResponse.json({ messages }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as { text?: unknown; confirm?: unknown };
  try {
    const m = await sendDirectMessage(user, id, typeof body.text === "string" ? body.text : "", new Date(), body.confirm === true);
    return NextResponse.json({ message: { id: m.id, senderId: m.senderId, text: m.text, createdAt: m.createdAt } });
  } catch (e) {
    if (e instanceof MessageWarning) return NextResponse.json({ warning: e.message }, { status: 409 });
    if (e instanceof MessageError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
