import { NextResponse } from "next/server";
import { audit, getCurrentUser, isAdmin } from "@/lib/auth";
import { readVerificationImage } from "@/lib/adapters/id-check";

// Admin-only. Every view of an ID photo is written to the audit log.
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const user = await getCurrentUser();
  if (!user || !isAdmin(user)) return new NextResponse("Not found", { status: 404 });
  const { file } = await ctx.params;
  const img = await readVerificationImage(file);
  if (!img) return new NextResponse("Not found", { status: 404 });
  await audit(user.id, "verification.view-image", file);
  return new NextResponse(new Uint8Array(img.data), {
    headers: { "Content-Type": img.type, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
