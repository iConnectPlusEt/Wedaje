import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { derivedSecret } from "@/lib/secret-box";

export const dynamic = "force-dynamic";

const routes = ["/", "/signup", "/signup/code", "/login", "/forgot", "/reset-password", "/preferences", "/companions", "/companions/[id]", "/become-companion", "/verify", "/verification", "/bookings/[id]", "/messages", "/messages/[id]", "/dashboard", "/profile", "/how-it-works", "/experiences", "/safety", "/request", "/other"] as const;
const targets = ["button", "link", "signup_form", "login_form", "booking_form", "profile_form", "search_form", "message_form", "signup_continue", "login_submit", "home_find_friends", "home_become_companion", "home_search", "home_activity", "companion_card", "companion_book", "booking_activity", "booking_time", "booking_place", "booking_back", "booking_next", "booking_submit", "notification_enable", "notification_disable", "install_app", "nav_discover", "nav_messages", "nav_bookings", "nav_safety", "nav_profile", "nav_browse", "nav_signup", "chat_send", "meeting_checkin", "meeting_end", "other"] as const;
const InputEvent = z.object({
  event: z.enum(["page_view", "click", "form_start", "form_submit", "form_success", "form_invalid", "form_stuck", "rage_click", "page_exit", "push_on", "push_off", "install_accept"]),
  route: z.enum(routes),
  target: z.enum(targets).optional(),
  device: z.enum(["mobile", "tablet", "desktop"]),
  durationMs: z.number().int().min(0).max(1_800_000).optional(),
});
const Batch = z.object({ sessionKey: z.string().uuid(), events: z.array(InputEvent).min(1).max(20) });

export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(req.url).host) return NextResponse.json({ error: "Origin not allowed" }, { status: 403 });
  const parsed = Batch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad analytics event" }, { status: 400 });

  const count = await db.productEvent.count({ where: { sessionKey: parsed.data.sessionKey, createdAt: { gte: new Date(Date.now() - 60_000) } } });
  if (count >= 120) return NextResponse.json({ error: "Event limit reached" }, { status: 429 });

  const user = await getCurrentUser().catch(() => null);
  const userKey = user ? createHmac("sha256", derivedSecret("product-analytics-user")).update(user.id).digest("hex") : null;
  const now = new Date();
  await db.productEvent.createMany({
    data: parsed.data.events.map((event) => ({
      sessionKey: parsed.data.sessionKey,
      userKey,
      event: event.event,
      route: event.route,
      target: event.target ?? null,
      device: event.device,
      durationMs: event.durationMs ?? null,
      createdAt: now,
    })),
  });
  return NextResponse.json({ ok: true });
}
