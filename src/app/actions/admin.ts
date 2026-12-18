"use server";

import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { audit, requireAdmin, isAdmin } from "@/lib/auth";
import { adminPaymentAction, confirmCbeTransfer, BookingError } from "@/lib/bookings";
import { deleteProfilePhoto, deleteVerificationImage, readProfilePhoto, storeProfilePhoto } from "@/lib/adapters/id-check";
import { EscrowError } from "@/lib/escrow";
import { makeVenueCode } from "@/lib/admin-setup";
import { validLatLng } from "@/lib/geo";
import { coordinatesFromMapsLink } from "@/lib/maps-link";
import { backWith, str } from "./helpers";
import { notifyUser } from "@/lib/notify";

/** Tell the person (Telegram / phone, if they connected one) that their ID was approved or not. Never throws. */
async function tellIdDecision(userId: string, approve: boolean) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  await notifyUser(userId, approve ? { kind: "ID_APPROVED", companion: u?.role === "COMPANION" } : { kind: "ID_REJECTED" });
}

/** Where an admin form returns to: its own `back` field when that is an /admin page, otherwise /admin. */
function backTo(form: FormData): string {
  const b = str(form, "back");
  return /^\/admin(\/[\w/-]*)?(\?[\w=&%.-]*)?$/.test(b) ? b : "/admin";
}

export async function reviewVerificationAction(form: FormData) {
  const admin = await requireAdmin();
  const v = await db.verification.findUnique({ where: { id: str(form, "verificationId") } });
  if (!v || v.status !== "PENDING") return backWith("/admin", "error", "That application was already reviewed.");
  const approve = str(form, "decision") === "approve";
  // Submissions made before retention consent was introduced keep their original delete-after-review promise.
  if (!v.retentionConsentAt) {
    await deleteVerificationImage(v.idImage);
    await deleteVerificationImage(v.selfie);
  }
  await db.$transaction([
    db.verification.update({
      where: { id: v.id },
      data: { status: approve ? "APPROVED" : "REJECTED", reviewerId: admin.id, reviewedAt: new Date(), ...(!v.retentionConsentAt ? { idImage: null, selfie: null } : {}), note: str(form, "note") || null },
    }),
    db.user.update({ where: { id: v.userId }, data: { verificationStatus: approve ? "APPROVED" : "REJECTED" } }),
  ]);
  // One check: the safety team compared the profile photo with the selfie and ID, so approving the ID approves the photo too.
  if (approve) {
    const u = await db.user.findUnique({ where: { id: v.userId }, select: { photo: true, pendingPhoto: true } });
    if (u?.pendingPhoto) {
      await db.user.update({ where: { id: v.userId }, data: { photo: u.pendingPhoto, pendingPhoto: null, photoStatus: "APPROVED" } });
      if (u.photo) await deleteProfilePhoto(u.photo).catch(() => {});
      await audit(admin.id, "photo.approve", v.userId);
    }
  }
  await audit(admin.id, approve ? "verification.approve" : "verification.reject", v.userId);
  await tellIdDecision(v.userId, approve);
  redirect(backTo(form));
}

export async function resolveAlertAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "alertId");
  await db.safetyAlert.update({ where: { id }, data: { status: "RESOLVED" } });
  await audit(admin.id, "alert.resolve", id);
  redirect("/admin");
}

export async function reportStatusAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "reportId");
  const status = str(form, "status") === "RESOLVED" ? "RESOLVED" : "ANSWERED";
  const report = await db.report.findUniqueOrThrow({ where: { id } });
  await db.report.update({ where: { id }, data: { status, answeredAt: report.answeredAt ?? new Date() } });
  await audit(admin.id, `report.${status.toLowerCase()}`, id);
  redirect("/admin");
}

export async function paymentAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "paymentId");
  const action = str(form, "action");
  try {
    if (action === "verify") await confirmCbeTransfer(id);
    else {
      const event = action === "release" ? "ADMIN_RELEASE" : action === "refund" ? "ADMIN_REFUND" : "REPORT_FILED";
      await adminPaymentAction(id, event, str(form, "transferRef"));
    }
  } catch (e) {
    if (e instanceof EscrowError || e instanceof BookingError) return backWith("/admin", "error", e.message);
    throw e;
  }
  await audit(admin.id, `payment.${action}`, id);
  redirect("/admin");
}

export async function userAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "userId");
  if (id === admin.id) return backWith(backTo(form), "error", "You can't change your own account here.");
  const action = str(form, "action");
  const user = await db.user.findUniqueOrThrow({ where: { id } });
  if (action === "strike") {
    const strikes = user.strikes + 1;
    // Strike policy: 1 = warning, 2 = suspension (unavailable), 3 = ban.
    await db.user.update({ where: { id }, data: { strikes, banned: strikes >= 3 } });
    if (strikes === 2) await db.companionProfile.updateMany({ where: { userId: id }, data: { available: false } });
  } else if (action === "ban") {
    await db.user.update({ where: { id }, data: { banned: true } });
  } else if (action === "unban") {
    await db.user.update({ where: { id }, data: { banned: false } });
  }
  await audit(admin.id, `user.${action}`, id);
  redirect(backTo(form));
}

export async function createVenueAction(form: FormData) {
  const admin = await requireAdmin();
  const name = str(form, "name");
  const area = str(form, "area");
  const address = str(form, "address");
  const kind = ["CAFE", "MALL", "GYM", "MUSEUM", "PARK"].includes(str(form, "kind")) ? str(form, "kind") : "CAFE";
  if (name.length < 2 || area.length < 2 || address.length < 2) return backWith("/admin", "error", "Fill in the venue name, area and address.");
  // Only mark a venue as a Safe Venue once the partner has confirmed and the staff were briefed.
  const confirmed = form.get("confirmed") === "on";
  let point = validLatLng(str(form, "lat"), str(form, "lng"));
  if (!point && str(form, "mapsLink")) point = await coordinatesFromMapsLink(str(form, "mapsLink"));
  let venue;
  for (let attempt = 0; attempt < 5 && !venue; attempt++) {
    try {
      venue = await db.venue.create({ data: { name, area, address, kind, checkinCode: makeVenueCode(), safeVenue: confirmed, staffBriefed: confirmed, partner: true, checked: true, lat: point?.lat, lng: point?.lng } });
    } catch (e) {
      if (attempt === 4) throw e; // check-in code collision: try another
    }
  }
  await audit(admin.id, "venue.create", venue!.id);
  redirect("/admin");
}

export async function toggleVenueAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "venueId");
  const venue = await db.venue.findUniqueOrThrow({ where: { id } });
  const listed = !venue.safeVenue;
  // Partner venues: listing means the staff are briefed. Public places keep their own flags.
  await db.venue.update({ where: { id }, data: venue.partner ? { safeVenue: listed, staffBriefed: listed } : { safeVenue: listed } });
  await audit(admin.id, listed ? "venue.list" : "venue.unlist", id);
  redirect("/admin");
}

export async function reviewPhotoAction(form: FormData) {
  const admin = await requireAdmin();
  const user = await db.user.findUnique({ where: { id: str(form, "userId") } });
  if (!user?.pendingPhoto) return backWith("/admin", "error", "That photo was already reviewed.");
  const approve = str(form, "decision") === "approve";
  if (approve) {
    await db.user.update({ where: { id: user.id }, data: { photo: user.pendingPhoto, pendingPhoto: null, photoStatus: "APPROVED" } });
    await deleteProfilePhoto(user.photo).catch(() => {});
  } else {
    await db.user.update({ where: { id: user.id }, data: { pendingPhoto: null, photoStatus: "REJECTED" } });
    await deleteProfilePhoto(user.pendingPhoto).catch(() => {});
  }
  await audit(admin.id, approve ? "photo.approve" : "photo.reject", user.id);
  redirect(backTo(form));
}

/** Copy an already-approved photo to another approved companion account after an admin confirms they are the same person. */
export async function copyApprovedPhotoAction(form: FormData) {
  const admin = await requireAdmin();
  const targetId = str(form, "userId");
  const sourceId = str(form, "sourceId");
  const back = backTo(form);
  if (!targetId || !sourceId || targetId === sourceId || form.get("samePerson") !== "on") {
    return backWith(back, "error", "Confirm that both approved accounts belong to the same person.");
  }

  const [source, target] = await Promise.all([
    db.user.findUnique({ where: { id: sourceId }, select: { id: true, role: true, verificationStatus: true, photo: true, photoStatus: true, banned: true } }),
    db.user.findUnique({ where: { id: targetId }, select: { id: true, role: true, verificationStatus: true, photo: true, pendingPhoto: true, banned: true } }),
  ]);
  if (!source || source.role !== "COMPANION" || source.verificationStatus !== "APPROVED" || source.photoStatus !== "APPROVED" || !source.photo || source.banned) {
    return backWith(back, "error", "Choose an approved companion account with an approved photo.");
  }
  if (!target || target.role !== "COMPANION" || target.verificationStatus !== "APPROVED" || target.banned || target.photo || target.pendingPhoto) {
    return backWith(back, "error", "This account is not eligible for a photo copy; check its approval and current photo first.");
  }

  const image = await readProfilePhoto(source.photo);
  if (!image) return backWith(back, "error", "The approved source photo could not be read.");
  let storedName: string | null = null;
  let attached = false;
  try {
    const photoBytes = new Uint8Array(image.data.byteLength);
    photoBytes.set(image.data);
    storedName = await storeProfilePhoto(new File([photoBytes.buffer], "approved-profile-photo", { type: image.type }));
    const updated = await db.user.updateMany({
      where: { id: target.id, role: "COMPANION", verificationStatus: "APPROVED", banned: false, photo: null, pendingPhoto: null },
      data: { photo: storedName, photoStatus: "APPROVED" },
    });
    if (updated.count !== 1) {
      await deleteProfilePhoto(storedName).catch(() => {});
      storedName = null;
      return backWith(back, "error", "The target account changed before the photo could be connected. Refresh and check it again.");
    }
    attached = true;
    await audit(admin.id, `photo.copy-approved-from:${source.id}`, target.id);
  } catch (error) {
    if (storedName && !attached) await deleteProfilePhoto(storedName).catch(() => {});
    throw error;
  }
  return backWith(back, "notice", "The approved photo is now connected to this profile.");
}

/** The safety team looked at a member-added public place (busy, public, correctly pinned): lift the daytime-only limit. */
export async function checkPlaceAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "venueId");
  await db.venue.update({ where: { id }, data: { checked: true } });
  await audit(admin.id, "place.check", id);
  redirect("/admin");
}

/** New or reported extra photos: approve/keep (clears any report) or remove (the file is deleted). */
export async function reviewGalleryPhotoAction(form: FormData) {
  const admin = await requireAdmin();
  const photo = await db.galleryPhoto.findUnique({ where: { id: str(form, "photoId") } });
  if (!photo) return backWith("/admin#gallery", "error", "That photo was already removed.");
  const keep = str(form, "decision") === "keep";
  if (keep) await db.galleryPhoto.update({ where: { id: photo.id }, data: { reportedAt: null, status: "APPROVED" } });
  else {
    await db.galleryPhoto.delete({ where: { id: photo.id } });
    await deleteProfilePhoto(photo.name).catch(() => {});
  }
  await audit(admin.id, keep ? "gallery.keep" : "gallery.remove", photo.userId);
  return backWith("/admin#gallery", "notice", keep ? (photo.status === "PENDING" ? "Photo approved." : "Photo kept.") : "Photo removed.");
}

/**
 * Password help: after calling the member and confirming it's them, the safety team sets a temporary password
 * and reads it out on the phone. It is shown once to the admin (a 2-minute cookie), never stored in plain text.
 */
export async function resetPasswordAction(form: FormData) {
  const admin = await requireAdmin();
  const user = await db.user.findUnique({ where: { id: str(form, "userId") } });
  const resettingSelf = user?.id === admin.id;
  if (!user || (isAdmin(user) && !resettingSelf)) return backWith("/admin#password-help", "error", "Another admin account can't be reset here.");
  const words = ["buna", "injera", "entoto", "meskel", "piassa", "abay", "tana", "lalibela"];
  const temp = `${words[randomInt(words.length)]}-${randomInt(1000, 10000)}`;
  const updated = await db.user.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(temp, 10), sessionVersion: { increment: 1 } },
    select: { sessionVersion: true },
  });
  if (resettingSelf) {
    const session = await getSession();
    session.sessionVersion = updated.sessionVersion;
    await session.save();
  }
  await audit(admin.id, "password.reset", user.id);
  (await cookies()).set("wedaj_temp_pw", JSON.stringify({ name: user.name, contact: user.phone ?? user.email, temp }), {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/admin", maxAge: 120,
  });
  redirect("/admin#password-help");
}

/** The companion sent their Wedaj fee by Telebirr: mark all their completed, unpaid meetings as paid. */
export async function markFeesPaidAction(form: FormData) {
  const admin = await requireAdmin();
  const companionId = str(form, "companionId");
  const { count } = await db.booking.updateMany({
    where: { companionId, status: { in: ["COMPLETED", "ENDED_EARLY"] }, wedajFee: { gt: 0 }, feePaidAt: null },
    data: { feePaidAt: new Date() },
  });
  await audit(admin.id, `fees.paid:${count}`, companionId);
  redirect("/admin#fees");
}

export async function markConciergeHandledAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "id");
  await db.conciergeRequest.update({ where: { id }, data: { handledAt: new Date() } });
  await audit(admin.id, "concierge.handled", id);
  redirect("/admin#concierge");
}

/**
 * Approve or reject a person's profile from the People page.
 * Approving without an ID check needs the admin to confirm they checked the person another way (in person, a video call).
 * Rejecting also closes any ID check waiting for them and hides a local friend from search.
 */
export async function profileDecisionAction(form: FormData) {
  const admin = await requireAdmin();
  const back = backTo(form);
  const user = await db.user.findUnique({ where: { id: str(form, "userId") } });
  if (!user || isAdmin(user) || user.id === admin.id) return backWith(back, "error", "You can't change this account here.");
  const approve = str(form, "decision") === "approve";
  const note = str(form, "note").slice(0, 300) || null;
  const pending = await db.verification.findFirst({ where: { userId: user.id, status: "PENDING" } });
  if (approve) {
    if (pending) return backWith(back, "error", "This person sent an ID: compare the selfie, photo and ID above, then approve there.");
    if (form.get("confirmed") !== "on") return backWith(back, "error", "Tick the box to confirm you checked who this person is.");
    await db.user.update({ where: { id: user.id }, data: { verificationStatus: "APPROVED" } });
  } else {
    if (pending) {
      if (!pending.retentionConsentAt) {
        await deleteVerificationImage(pending.idImage);
        await deleteVerificationImage(pending.selfie);
      }
      await db.verification.update({ where: { id: pending.id }, data: { status: "REJECTED", reviewerId: admin.id, reviewedAt: new Date(), ...(!pending.retentionConsentAt ? { idImage: null, selfie: null } : {}), note } });
    }
    await db.user.update({ where: { id: user.id }, data: { verificationStatus: "REJECTED" } });
  }
  await audit(admin.id, approve ? "profile.approve" : "profile.reject", user.id);
  await tellIdDecision(user.id, approve);
  return backWith(back, "notice", approve ? `${user.name} is approved.` : `${user.name} is not approved. They can send their ID again from their profile.`);
}

/** Show or hide a local friend in search without changing their approval. */
export async function listingAction(form: FormData) {
  const admin = await requireAdmin();
  const id = str(form, "userId");
  const show = str(form, "show") === "1";
  await db.companionProfile.updateMany({ where: { userId: id }, data: { available: show } });
  await audit(admin.id, show ? "listing.show" : "listing.hide", id);
  redirect(backTo(form));
}
