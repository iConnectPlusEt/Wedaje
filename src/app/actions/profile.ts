"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { deleteProfilePhoto, storeProfilePhoto, storeVerificationImage } from "@/lib/adapters/id-check";
import { AREAS, CATEGORY_KEYS, GOOD_TO_KNOW_KEYS, LANGUAGES, MAX_GALLERY_PHOTOS, parseBirthDate, validName, CATEGORIES, type CategoryKey } from "@/lib/constants";
import { MIN_RATE, validRate } from "@/lib/pricing";
import { checkMessage } from "@/lib/contact-filter";
import { DEFAULT_SLOTS } from "@/lib/availability";
import { backWith, safeNext, str } from "./helpers";
import { liveCodeToSave } from "@/lib/live-code";

export async function submitVerification(form: FormData) {
  const user = await requireUser("/verify");
  const next = safeNext(str(form, "next"), "");
  const here = next ? `/verify?next=${encodeURIComponent(next)}` : "/verify";
  if (user.verificationStatus === "APPROVED") redirect("/dashboard");
  const idFile = form.get("idImage");
  const selfieFile = form.get("selfie");
  if (!(idFile instanceof File) || !(selfieFile instanceof File) || idFile.size === 0 || selfieFile.size === 0) {
    return backWith(here, "error", "Add both a photo of your ID and a selfie.");
  }
  const idType = str(form, "idType") === "PASSPORT" ? "PASSPORT" : "FAYDA";
  const trustedContact = str(form, "trustedContact").replace(/[^\d+]/g, "").slice(0, 15) || null;
  const gender = ["FEMALE", "MALE"].includes(str(form, "gender")) ? str(form, "gender") : user.gender;
  const dob = parseBirthDate(str(form, "birthDate"));
  if ("error" in dob) return backWith(here, "error", dob.error);
  if (form.get("idConsent") !== "on") return backWith(here, "error", "Please agree to how the safety team checks your ID photos.");
  let idImage: string, selfie: string;
  try {
    idImage = await storeVerificationImage(idFile as File);
    selfie = await storeVerificationImage(selfieFile as File);
  } catch (e) {
    return backWith(here, "error", (e as Error).message);
  }
  await db.$transaction([
    db.verification.create({ data: { userId: user.id, idImage: idImage!, selfie: selfie!, idType, ...(form.get("retainIdConsent") === "on" ? { retentionConsentAt: new Date() } : {}), liveCode: liveCodeToSave(user.id, str(form, "liveCode")) } }),
    db.user.update({ where: { id: user.id }, data: { verificationStatus: "PENDING", gender, birthDate: dob.date, ...(trustedContact ? { trustedContact } : {}) } }),
  ]);
  redirect(here);
}

function picks(form: FormData, key: string, allowed: readonly string[]): string[] {
  return form.getAll(key).filter((v): v is string => typeof v === "string" && allowed.includes(v));
}

export async function saveCompanionProfile(form: FormData) {
  const user = await requireUser("/become-companion");
  const editing = str(form, "from") === "profile";
  const back = editing ? "/profile" : "/become-companion";
  const name = str(form, "name");
  const bio = str(form, "bio");
  const categories = picks(form, "categories", CATEGORY_KEYS);
  const languages = picks(form, "languages", LANGUAGES);
  const areas = picks(form, "areas", AREAS);
  const hourlyRate = Number(str(form, "hourlyRate"));
  const photo = form.get("photo");
  const hasNewPhoto = photo instanceof File && photo.size > 0;
  const errors: string[] = [];
  if (bio.length < 60) errors.push("Write at least 60 characters about yourself (what you'd do together, your areas).");
  if (!categories.length) errors.push("Pick at least one thing you offer.");
  if (!areas.length) errors.push("Pick your area.");
  if (!validRate(hourlyRate)) errors.push(`Set your price per hour (any whole number from ${MIN_RATE} ETB).`);
  // A different price for some activities, or "pay what you want" (0). Empty means the main price.
  const activityPrices: Record<string, number> = {};
  for (const k of categories) {
    if (form.get(`pwyw_${k}`) === "on") { activityPrices[k] = 0; continue; }
    const raw = str(form, `price_${k}`);
    if (!raw) continue;
    const n = Number(raw);
    if (validRate(n)) { if (n !== hourlyRate) activityPrices[k] = n; } else errors.push(`Check the price for ${CATEGORIES[k as CategoryKey]?.label ?? k}.`);
  }
  if (!editing && !hasNewPhoto && !user.photo && !user.pendingPhoto) errors.push("Add a photo of your face.");
  if (editing && name.length < 2) errors.push("Enter your first name.");
  else if (editing && !validName(name)) errors.push("Use letters only for your first name (spaces, hyphens and apostrophes are fine).");
  // Rich profile fields (Profile page only).
  const rich: Record<string, string | number | null> = {};
  let birthDate: Date | null = null;
  if (form.has("headline")) {
    const list = (key: string, max: number, each: number) => str(form, key).split(",").map((x) => x.trim().slice(0, each)).filter(Boolean).slice(0, max).join(", ");
    rich.headline = str(form, "headline").slice(0, 70);
    rich.occupation = str(form, "occupation").slice(0, 60);
    rich.favoriteSpots = list("favoriteSpots", 5, 30);
    rich.idealMeetup = str(form, "idealMeetup").slice(0, 300);
    rich.goodToKnow = picks(form, "goodToKnow", GOOD_TO_KNOW_KEYS).join(",");
    const raw = str(form, "birthDate");
    if (raw) {
      const dob = parseBirthDate(raw);
      if ("error" in dob) errors.push(dob.error);
      else { birthDate = dob.date; rich.birthYear = dob.date.getUTCFullYear(); }
    }
  }
  // Profiles are public: no phone numbers, handles or links (all contact stays in the app), and strictly platonic.
  const text = [bio, name, str(form, "personality"), str(form, "interests"), ...Object.values(rich).filter((v) => typeof v === "string")].join("\n");
  const check = checkMessage(text);
  if (check.blocked) errors.push(`Please remove the ${check.reasons[0]}. Contact details stay private until you meet through Wedaj.`);
  else if (check.flagged) errors.push("Please keep your profile strictly platonic.");
  if (errors.length) return backWith(back, "error", errors.join(" "));

  let photoName: string | null = null;
  if (hasNewPhoto) {
    try {
      photoName = await storeProfilePhoto(photo as File);
    } catch (e) {
      return backWith(back, "error", (e as Error).message);
    }
  }
  // Edit-profile fields only change when the form sends them.
  const optional = (key: string) => {
    if (!form.has(key)) return {};
    return { [key]: str(form, key).split(",").map((x) => x.trim().slice(0, 20)).filter(Boolean).slice(0, 4).join(",") };
  };
  const data = {
    bio: bio.slice(0, 800),
    categories: categories.join(","),
    languages: (languages.length ? languages : ["Amharic", "English"]).join(","),
    areas: areas.join(","),
    hourlyRate,
    ...(form.has("pricesForm") ? { activityPrices: Object.keys(activityPrices).length ? JSON.stringify(activityPrices) : "" } : {}),
    ...optional("personality"),
    ...optional("interests"),
    ...rich,
  };
  const profile = await db.companionProfile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...data, publicPlaces: true, avatarHue: Math.floor(Math.random() * 360), availabilityConfirmedAt: new Date() },
    update: data,
    include: { slots: { select: { id: true } } },
  });
  await db.$transaction([
    // New companions start open every day 10 am – 8 pm, so they show up as soon as their ID is approved.
    ...(profile.slots.length ? [] : DEFAULT_SLOTS.map((slot) => db.availability.create({ data: { ...slot, profileId: profile.id } }))),
    db.user.update({
      where: { id: user.id },
      data: { role: user.role === "ADMIN" ? "ADMIN" : "COMPANION", ...(editing ? { name: name.slice(0, 40) } : {}), ...(birthDate ? { birthDate } : {}), ...(photoName ? { pendingPhoto: photoName, photoStatus: "PENDING" } : {}) },
    }),
  ]);
  if (photoName) await deleteProfilePhoto(user.pendingPhoto).catch(() => {});
  if (editing) return backWith("/profile", "notice", photoName ? "Saved. Your new photo shows once the safety team checks it." : "Saved.");
  if (user.verificationStatus === "PENDING" || user.verificationStatus === "APPROVED") return backWith("/dashboard", "notice", "Profile saved.");
  redirect("/verify");
}

export async function toggleAvailability() {
  const user = await requireUser("/dashboard");
  if (!user.profile) redirect("/become-companion");
  await db.companionProfile.update({ where: { userId: user.id }, data: { available: !user.profile.available } });
  redirect("/dashboard");
}

export async function uploadPhotoAction(form: FormData) {
  const returnTo = str(form, "returnTo") === "/profile" ? "/profile" : "/photo";
  const user = await requireUser(returnTo);
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return backWith(returnTo, "error", "Choose a photo of your face.");
  if (form.get("consent") !== "on") return backWith(returnTo, "error", "Confirm the photo is a clear, recent photo of you.");
  let name: string;
  try {
    name = await storeProfilePhoto(file as File);
  } catch (e) {
    return backWith(returnTo, "error", (e as Error).message);
  }
  const old = user.pendingPhoto;
  // The safety team checks every new photo against the ID selfie (or the current photo) before anyone else can see it.
  // Until then the current approved photo, if any, stays on the profile.
  await db.user.update({ where: { id: user.id }, data: { pendingPhoto: name!, photoStatus: "PENDING" } });
  await deleteProfilePhoto(old).catch(() => {});
  return backWith(returnTo, "notice", "Photo uploaded. The safety team will check it against your ID selfie, then it shows on your profile.");
}

export async function removePhotoAction() {
  const user = await requireUser("/photo");
  await db.user.update({ where: { id: user.id }, data: { photo: null, pendingPhoto: null, photoStatus: "NONE" } });
  await deleteProfilePhoto(user.photo).catch(() => {});
  await deleteProfilePhoto(user.pendingPhoto).catch(() => {});
  return backWith("/photo", "notice", "Photo removed.");
}

/** Companions set their weekly open times (Addis time). Saving also confirms them for the next 14 days. */
export async function saveAvailabilityAction(form: FormData) {
  const user = await requireUser("/dashboard");
  if (!user.profile) return backWith("/dashboard", "error", "Only local friends set open times.");
  const slots: { weekday: number; startMin: number; endMin: number }[] = [];
  for (let d = 0; d < 7; d++) {
    if (form.get(`on${d}`) !== "on") continue;
    const from = Number(str(form, `from${d}`));
    const to = Number(str(form, `to${d}`));
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 8 || to > 21 || to <= from) {
      return backWith("/dashboard", "error", "Each open day needs a start before its end, between 8 am and 9 pm.");
    }
    slots.push({ weekday: d, startMin: from * 60, endMin: to * 60 });
  }
  await db.$transaction([
    db.availability.deleteMany({ where: { profileId: user.profile!.id } }),
    ...slots.map((s) => db.availability.create({ data: { ...s, profileId: user.profile!.id } })),
    db.companionProfile.update({ where: { id: user.profile!.id }, data: { availabilityConfirmedAt: new Date(), slotsSetAt: new Date() } }),
  ]);
  return backWith("/dashboard", "notice", slots.length ? "Open times saved. Customers can book you in these times." : "All open times removed. Customers can't book you until you add some.");
}

export async function confirmAvailabilityAction() {
  const user = await requireUser("/dashboard");
  if (!user.profile) return backWith("/dashboard", "error", "Only local friends set open times.");
  const slots = await db.availability.count({ where: { profileId: user.profile.id } });
  if (!slots || !user.profile.slotsSetAt) return backWith("/dashboard", "error", "Save your open times first.");
  const now = new Date();
  await db.companionProfile.update({ where: { id: user.profile.id }, data: { availabilityConfirmedAt: now, slotsSetAt: now } });
  return backWith("/dashboard", "notice", "Thanks. Your open times are confirmed for 14 more days.");
}

export async function saveBoundariesAction(form: FormData) {
  const user = await requireUser("/dashboard");
  if (!user.profile) return backWith("/dashboard", "error", "Only local friends have these settings.");
  await db.companionProfile.update({
    where: { id: user.profile!.id },
    data: {
      womenOnly: form.get("womenOnly") === "on", publicPlaces: form.get("publicPlaces") === "on", pauseRepeat: form.get("pauseRepeat") === "on",
      daytimeOnly: form.get("daytimeOnly") === "on",
      maxHours: [1, 2, 3, 4, 5, 6].includes(Number(str(form, "maxHours"))) ? Number(str(form, "maxHours")) : null,
    },
  });
  return backWith("/dashboard", "notice", "Your boundaries are saved.");
}

export async function toggleFavoriteAction(form: FormData) {
  const companionId = str(form, "companionId");
  const user = await requireUser(`/companions/${companionId}`);
  const existing = await db.favorite.findUnique({ where: { userId_companionId: { userId: user.id, companionId } } });
  if (existing) await db.favorite.delete({ where: { id: existing.id } });
  else await db.favorite.create({ data: { userId: user.id, companionId } });
  redirect(`/companions/${companionId}`);
}

/** Customers edit their name and photo on the Profile page. */
export async function saveBasicProfileAction(form: FormData) {
  const user = await requireUser("/profile");
  const name = str(form, "name");
  if (name.length < 2) return backWith("/profile", "error", "Enter your first name.");
  if (!validName(name)) return backWith("/profile", "error", "Use letters only for your first name (spaces, hyphens and apostrophes are fine).");
  const photo = form.get("photo");
  let photoName: string | null = null;
  if (photo instanceof File && photo.size > 0) {
    try {
      photoName = await storeProfilePhoto(photo);
    } catch (e) {
      return backWith("/profile", "error", (e as Error).message);
    }
  }
  await db.user.update({ where: { id: user.id }, data: { name: name.slice(0, 40), ...(photoName ? { pendingPhoto: photoName, photoStatus: "PENDING" } : {}) } });
  if (photoName) await deleteProfilePhoto(user.pendingPhoto).catch(() => {});
  return backWith("/profile", "notice", photoName ? "Saved. Your new photo shows once the safety team checks it." : "Saved.");
}

/** Companions add up to 5 extra photos. Each waits for the safety team; approved photos can still be reported. */
export async function addGalleryPhotoAction(form: FormData) {
  const user = await requireUser("/profile");
  if (!user.profile) return backWith("/profile", "error", "Only local friends have a photo gallery.");
  const count = await db.galleryPhoto.count({ where: { userId: user.id } });
  if (count >= MAX_GALLERY_PHOTOS) return backWith("/profile#gallery", "error", `You can have up to ${MAX_GALLERY_PHOTOS} extra photos. Remove one first.`);
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return backWith("/profile#gallery", "error", "Choose a photo.");
  let name: string;
  try {
    name = await storeProfilePhoto(file as File);
  } catch (e) {
    return backWith("/profile#gallery", "error", (e as Error).message);
  }
  await db.galleryPhoto.create({ data: { userId: user.id, name: name!, status: "PENDING" } });
  return backWith("/profile#gallery", "notice", "Photo added. It shows on your profile once the safety team checks it, usually within a few hours.");
}

export async function removeGalleryPhotoAction(form: FormData) {
  const user = await requireUser("/profile");
  const photo = await db.galleryPhoto.findFirst({ where: { id: str(form, "photoId"), userId: user.id } });
  if (photo) {
    await db.galleryPhoto.delete({ where: { id: photo.id } });
    await deleteProfilePhoto(photo.name).catch(() => {});
  }
  return backWith("/profile#gallery", "notice", "Photo removed.");
}

/** Anyone signed in can report an extra photo (suggestive, someone else, contact details). The safety team decides. */
export async function reportGalleryPhotoAction(form: FormData) {
  const photoId = str(form, "photoId");
  const back = str(form, "back").startsWith("/companions/") ? str(form, "back") : "/companions";
  await requireUser(back);
  await db.galleryPhoto.updateMany({ where: { id: photoId, reportedAt: null }, data: { reportedAt: new Date() } });
  return backWith(back, "notice", "Thanks. The safety team will look at this photo.");
}
