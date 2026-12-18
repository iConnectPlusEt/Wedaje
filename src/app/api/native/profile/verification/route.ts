import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { storeVerificationImage } from "@/lib/adapters/id-check";
import { parseBirthDate } from "@/lib/constants";
import { liveCodeToSave } from "@/lib/live-code";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (user.verificationStatus === "APPROVED") return NextResponse.json({ error: "Your ID is already approved." }, { status: 409 });
  const form = await request.formData();
  const idImage = form.get("idImage"), selfie = form.get("selfie");
  if (!(idImage instanceof File) || !(selfie instanceof File) || !idImage.size || !selfie.size) return NextResponse.json({ error: "Add both a photo of your ID and a selfie." }, { status: 400 });
  if (form.get("idConsent") !== "true") return NextResponse.json({ error: "Agree to the ID photo review before submitting." }, { status: 400 });
  const dob = parseBirthDate(String(form.get("birthDate") ?? ""));
  if ("error" in dob) return NextResponse.json({ error: dob.error }, { status: 400 });
  const idType = form.get("idType") === "PASSPORT" ? "PASSPORT" : "FAYDA";
  const trustedContact = String(form.get("trustedContact") ?? "").replace(/[^\d+]/g, "").slice(0, 15) || null;
  try {
    const idFile = await storeVerificationImage(idImage);
    const selfieFile = await storeVerificationImage(selfie);
    await db.$transaction([
      db.verification.create({ data: { userId: user.id, idImage: idFile, selfie: selfieFile, idType, liveCode: liveCodeToSave(user.id, String(form.get("liveCode") ?? "")), ...(form.get("retainIdConsent") === "true" ? { retentionConsentAt: new Date() } : {}) } }),
      db.user.update({ where: { id: user.id }, data: { verificationStatus: "PENDING", birthDate: dob.date, ...(trustedContact ? { trustedContact } : {}) } }),
    ]);
    return NextResponse.json({ ok: true, verificationStatus: "PENDING" }, { status: 201 });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "ID submission failed." }, { status: 400 }); }
}
