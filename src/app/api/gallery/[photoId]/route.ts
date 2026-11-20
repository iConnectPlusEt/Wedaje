import { NextResponse } from "next/server";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { readProfilePhoto } from "@/lib/adapters/id-check";
import { db } from "@/lib/db";
import { canSeePhoto } from "@/lib/photos";

// Extra profile photos. Approved ones follow the same rule as the main photo; photos waiting for review
// are visible only to their owner and the safety team.
export async function GET(_req: Request, ctx: { params: Promise<{ photoId: string }> }) {
  const viewer = await getCurrentUser();
  const { photoId } = await ctx.params;
  const g = await db.galleryPhoto.findUnique({ where: { id: photoId }, include: { user: { select: { id: true, role: true, banned: true } } } });
  if (!g || g.user.banned) return new NextResponse("Not found", { status: 404 });
  const ownerOrAdmin = !!viewer && !viewer.banned && (viewer.id === g.userId || isAdmin(viewer));
  const allowed = g.status === "APPROVED" ? canSeePhoto(viewer, { id: g.user.id, role: g.user.role, photo: g.name }) : ownerOrAdmin;
  if (!allowed) return new NextResponse("Not found", { status: 404 });
  const img = await readProfilePhoto(g.name);
  if (!img) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(img.data), {
    headers: { "Content-Type": img.type, "Cache-Control": g.status === "APPROVED" ? "private, max-age=300" : "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
