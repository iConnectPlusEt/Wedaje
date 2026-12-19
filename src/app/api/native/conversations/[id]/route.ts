import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { loadConversationFor, markRead, sendDirectMessage, MessageError, MessageWarning } from "@/lib/messages";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to view messages." }, { status: 401 });
  const { id } = await params;
  try {
    const conversation = await loadConversationFor(user, id);
    await markRead(user, id);
    const messages = await db.directMessage.findMany({ where: { conversationId: id }, orderBy: { createdAt: "asc" }, take: 200, select: { id: true, senderId: true, text: true, createdAt: true } });
    return NextResponse.json({ id, otherName: conversation.customerId === user.id ? conversation.companion.name : conversation.customer.name, messages, requiresPlatonicAcknowledgement: !user.platonicMessagingAcknowledgedAt });
  } catch (error) {
    if (error instanceof MessageError) return NextResponse.json({ error: error.message }, { status: 404 });
    throw error;
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to send messages." }, { status: 401 });
  const { id } = await params;
  const { text, confirmed } = await request.json().catch(() => ({})) as { text?: string; confirmed?: boolean };
  try {
    const message = await sendDirectMessage(user, id, text ?? "", new Date(), confirmed === true);
    return NextResponse.json({ id: message.id, createdAt: message.createdAt });
  } catch (error) {
    if (error instanceof MessageWarning) return NextResponse.json({ warning: error.message }, { status: 409 });
    if (error instanceof MessageError) return NextResponse.json({ error: error.message }, { status: 400 });
    throw error;
  }
}
