import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { readProfilePhoto } from "@/lib/adapters/id-check";
import { db } from "@/lib/db";
import { canSeePendingPhoto, canSeePhoto } from "@/lib/photos";

// Profile photos are private files. This is the only way to get one, and it checks who is asking every time.
export async function GET(req: Request, ctx: { params: Promise<{ userId: string }> }) {
  const viewer = await getCurrentUser();
  const { userId } = await ctx.params;
  const owner = await db.user.findUnique({ where: { id: userId }, select: { id: true, role: true, photo: true, pendingPhoto: true } });
  if (!owner) return new NextResponse("Not found", { status: 404 });
  if (new URL(req.url).searchParams.get("pending") === "1") {
    if (!canSeePendingPhoto(viewer, owner)) return new NextResponse("Not found", { status: 404 });
    return send(await readProfilePhoto(owner.pendingPhoto!), "private, no-store");
  }
  const hasBooking =
    !!viewer &&
    (await db.booking.count({ where: { OR: [{ customerId: owner.id, companionId: viewer.id }, { customerId: viewer.id, companionId: owner.id }] } })) > 0;
  if (!canSeePhoto(viewer, owner, hasBooking)) return new NextResponse("Not found", { status: 404 });
  return send(await readProfilePhoto(owner.photo!), "private, max-age=300");
}

function send(img: { data: Buffer; type: string } | null, cache: string) {
  if (!img) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(img.data), {
    headers: { "Content-Type": img.type, "Cache-Control": cache, "X-Content-Type-Options": "nosniff" },
  });
}
