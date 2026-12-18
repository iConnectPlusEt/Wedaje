import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteProfilePhoto, storeProfilePhoto } from "@/lib/adapters/id-check";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const form = await request.formData();
  const file = form.get("photo");
  if (!(file instanceof File) || !file.size || form.get("consent") !== "true") return NextResponse.json({ error: "Choose a clear photo of yourself and confirm it is yours." }, { status: 400 });
  try {
    const name = await storeProfilePhoto(file);
    await db.user.update({ where: { id: user.id }, data: { pendingPhoto: name, photoStatus: "PENDING" } });
    await deleteProfilePhoto(user.pendingPhoto).catch(() => {});
    return NextResponse.json({ ok: true, photoStatus: "PENDING" });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Photo upload failed." }, { status: 400 }); }
}
