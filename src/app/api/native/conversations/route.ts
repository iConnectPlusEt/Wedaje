import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listConversations, startConversation, MessageError } from "@/lib/messages";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to view messages." }, { status: 401 });
  const conversations = await listConversations(user.id);
  return NextResponse.json({ conversations: conversations.map((c) => ({ id: c.id, otherId: c.other.id, otherName: c.other.name, lastMessage: c.last?.text ?? "", unread: c.unread, updatedAt: c.last?.createdAt ?? null })) }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to message." }, { status: 401 });
  const { companionId, acceptPlatonicRules } = await request.json().catch(() => ({})) as { companionId?: string; acceptPlatonicRules?: boolean };
  if (!companionId) return NextResponse.json({ error: "Choose a companion." }, { status: 400 });
  try {
    const conversation = await startConversation(user, companionId, new Date(), acceptPlatonicRules === true);
    return NextResponse.json({ id: conversation.id });
  } catch (error) {
    if (error instanceof MessageError) return NextResponse.json({ error: error.message }, { status: 400 });
    throw error;
  }
}
