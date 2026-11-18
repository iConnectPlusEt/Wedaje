"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { deleteProfilePhoto, storeProfilePhoto, storeVerificationImage } from "@/lib/adapters/id-check";
import { AREAS, CATEGORY_KEYS, LANGUAGES } from "@/lib/constants";
import { backWith, str } from "./helpers";

export async function submitVerification(form: FormData) {
  const user = await requireUser("/verify");
  if (user.verificationStatus === "APPROVED") redirect("/dashboard");
  const idFile = form.get("idImage");
  const selfieFile = form.get("selfie");
  if (!(idFile instanceof File) || !(selfieFile instanceof File) || idFile.size === 0 || selfieFile.size === 0) {
    backWith("/verify", "error", "Add both a photo of your ID and a selfie.");
  }
  const idType = str(form, "idType") === "PASSPORT" ? "PASSPORT" : "FAYDA";
  const trustedContact = str(form, "trustedContact").replace(/[^\d+]/g, "").slice(0, 15) || null;
  let idImage: string, selfie: string;
  try {
    idImage = await storeVerificationImage(idFile as File);
    selfie = await storeVerificationImage(selfieFile as File);
  } catch (e) {
    backWith("/verify", "error", (e as Error).message);
  }
  await db.$transaction([
    db.verification.create({ data: { userId: user.id, idImage: idImage!, selfie: selfie!, idType } }),
    db.user.update({ where: { id: user.id }, data: { verificationStatus: "PENDING", trustedContact } }),
  ]);
  backWith("/verify", "notice", "submitted");
}

function picks(form: FormData, key: string, allowed: readonly string[]): string[] {
  return form.getAll(key).filter((v): v is string => typeof v === "string" && allowed.includes(v));
}

export async function saveCompanionProfile(form: FormData) {
  const user = await requireUser("/become-companion");
  const bio = str(form, "bio");
  const categories = picks(form, "categories", CATEGORY_KEYS);
  const languages = picks(form, "languages", LANGUAGES);
  const areas = picks(form, "areas", AREAS);
  const hourlyRate = Number(str(form, "hourlyRate"));
  const womenOnly = form.get("womenOnly") === "on";
  const publicPlaces = form.get("publicPlaces") === "on";
  const errors: string[] = [];
  if (bio.length < 40) errors.push("Write at least a couple of sentences about yourself (40+ characters).");
  if (!categories.length) errors.push("Pick at least one service.");
  if (!languages.length) errors.push("Pick at least one language.");
  if (!areas.length) errors.push("Pick at least one area.");
  if (!Number.isInteger(hourlyRate) || hourlyRate < 200 || hourlyRate > 3000) errors.push("Set an hourly rate between 200 and 3,000 ETB.");
  if (errors.length) backWith("/become-companion", "error", errors.join(" "));
  const data = { bio: bio.slice(0, 800), categories: categories.join(","), languages: languages.join(","), areas: areas.join(","), hourlyRate, womenOnly, publicPlaces };
  await db.$transaction([
    db.companionProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data, avatarHue: Math.floor(Math.random() * 360) }, update: data }),
    db.user.update({ where: { id: user.id }, data: { role: user.role === "ADMIN" ? "ADMIN" : "COMPANION" } }),
  ]);
  redirect(user.verificationStatus === "APPROVED" ? "/dashboard?notice=Profile%20saved" : "/verify");
}

export async function toggleAvailability() {
  const user = await requireUser("/dashboard");
  if (!user.profile) redirect("/become-companion");
  await db.companionProfile.update({ where: { userId: user.id }, data: { available: !user.profile.available } });
  redirect("/dashboard");
}

export async function uploadPhotoAction(form: FormData) {
  const user = await requireUser("/photo");
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) backWith("/photo", "error", "Choose a photo of your face.");
  if (form.get("consent") !== "on") backWith("/photo", "error", "Confirm the photo is a clear, recent photo of you.");
  let name: string;
  try {
    name = await storeProfilePhoto(file as File);
  } catch (e) {
    backWith("/photo", "error", (e as Error).message);
  }
  const old = user.pendingPhoto;
  // The safety team checks every new photo against the ID selfie (or the current photo) before anyone else can see it.
  // Until then the current approved photo, if any, stays on the profile.
  await db.user.update({ where: { id: user.id }, data: { pendingPhoto: name!, photoStatus: "PENDING" } });
  await deleteProfilePhoto(old).catch(() => {});
  backWith("/photo", "notice", "Photo uploaded. The safety team will check it against your ID selfie, then it shows on your profile.");
}

export async function removePhotoAction() {
  const user = await requireUser("/photo");
  await db.user.update({ where: { id: user.id }, data: { photo: null, pendingPhoto: null, photoStatus: "NONE" } });
  await deleteProfilePhoto(user.photo).catch(() => {});
  await deleteProfilePhoto(user.pendingPhoto).catch(() => {});
  backWith("/photo", "notice", "Photo removed.");
}
