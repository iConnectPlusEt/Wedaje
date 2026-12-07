import { NextResponse } from "next/server";
import { readProfilePhoto } from "@/lib/adapters/id-check";
import { guestBooking } from "@/lib/guests";

// The local friend's approved photo, for the guest to recognise them. Only through a valid guest link.
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const b = await guestBooking(token);
  if (!b || !b.companion.photo || b.status === "CANCELLED" || b.status === "DECLINED" || b.status === "EXPIRED") return new NextResponse("Not found", { status: 404 });
  const img = await readProfilePhoto(b.companion.photo);
  if (!img) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(img.data), {
    headers: { "Content-Type": img.type, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" },
  });
}
