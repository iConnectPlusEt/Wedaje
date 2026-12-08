import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, isAdmin as isAdminUser } from "@/lib/auth";
import { BookingError, loadBookingFor, sweepMissedCheckins } from "@/lib/bookings";
import { moderateMessage } from "@/lib/ai-moderation";
import { checkMessage } from "@/lib/contact-filter";
import { notifyMessage } from "@/lib/notify";
import { db } from "@/lib/db";
import { isBlockedBetween } from "@/lib/blocks";

export const dynamic = "force-dynamic";

const CHAT_STATUSES = new Set(["REQUESTED", "ACCEPTED", "PAID", "IN_PROGRESS", "COMPLETED", "ENDED_EARLY"]);

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const booking = await loadBookingFor(user, id);
    await sweepMissedCheckins();
    const messages = await db.message.findMany({
      where: { bookingId: booking.id },
      orderBy: { createdAt: "asc" },
      take: 200,
      include: { sender: { select: { name: true } } },
    });
    const isAdmin = isAdminUser(user);
    return NextResponse.json({
      messages: messages
        // Blocked messages are visible only to the sender (as a stub) and to admins.
        .filter((m) => !m.blocked || m.senderId === user.id || isAdmin)
        .map((m) => ({
          id: m.id,
          mine: m.senderId === user.id,
          name: m.sender.name,
          text: m.blocked ? (isAdmin ? `[blocked] ${m.text}` : "Message blocked: contact details can't be shared.") : m.text,
          blocked: m.blocked,
          at: m.createdAt.toISOString(),
        })),
    });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 404 });
    throw e;
  }
}

const Body = z.object({ text: z.string().trim().min(1).max(1000) });

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await ctx.params;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write a message first." }, { status: 400 });
  try {
    const booking = await loadBookingFor(user, id);
    if (booking.customerId !== user.id && booking.companionId !== user.id) {
      return NextResponse.json({ error: "Only the people in this booking can chat." }, { status: 403 });
    }
    if (!CHAT_STATUSES.has(booking.status) || (await isBlockedBetween(booking.customerId, booking.companionId))) {
      return NextResponse.json({ error: "Chat is closed for this booking." }, { status: 409 });
    }
    const result = checkMessage(parsed.data.text);
    // Messages that pass the contact filter also go through AI moderation. It only flags for the safety team
    // and fails open, so it never blocks a conversation or slows the chat noticeably (4 s limit).
    const ai = result.blocked ? { flagged: false } : await moderateMessage(parsed.data.text);
    await db.message.create({ data: { bookingId: booking.id, senderId: user.id, text: parsed.data.text, blocked: result.blocked, flagged: result.flagged || ai.flagged } });
    if (result.blocked) {
      return NextResponse.json({
        blocked: true,
        warning: `Not sent: ${result.reasons.join(", ")}. To keep you protected, contact details can't be shared. Plan the meeting here instead.`,
      });
    }
    await notifyMessage(booking.customerId === user.id ? booking.companionId : booking.customerId, user.name, `booking-${booking.id}`, `/bookings/${booking.id}`);
    return NextResponse.json({ blocked: false });
  } catch (e) {
    if (e instanceof BookingError) return NextResponse.json({ error: e.message }, { status: 404 });
    throw e;
  }
}
