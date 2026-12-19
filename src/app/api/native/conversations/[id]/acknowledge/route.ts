import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { acknowledgeMessagingRules, loadConversationFor, MessageError } from "@/lib/messages";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await params;
  const body = await request.json().catch(() => ({})) as { agree?: boolean };
  if (body.agree !== true) return NextResponse.json({ error: "Please agree to Wedaj’s platonic messaging rules." }, { status: 400 });
  try {
    await loadConversationFor(user, id);
    await acknowledgeMessagingRules(user);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof MessageError) return NextResponse.json({ error: error.message }, { status: 400 });
    throw error;
  }
}
