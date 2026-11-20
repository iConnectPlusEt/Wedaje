import { isAdmin } from "./admin-access";
// Who may see whose profile photo. Pure function, unit tested.
// - Companion photos (approved by the safety team) follow PHOTO_ACCESS:
//     public   = everyone, even visitors (the default: browse before signing up)
//     members  = anyone logged in
//     verified = only members whose ID is approved (the strictest setting)
// - A customer's photo is shown only to companions who have a booking with that customer (two-way safety).
// - People always see their own photo; the safety team sees every photo.

export type PhotoViewer = { id: string; role: string; verificationStatus: string; banned?: boolean; email?: string | null; phone?: string | null } | null;
export type PhotoOwner = { id: string; role: string; photo: string | null }; // `photo` only ever holds an APPROVED photo

export type PhotoAccess = "public" | "members" | "verified";

/** Set PHOTO_ACCESS on the host to change who sees companion photos. One switch, no code change. */
export function photoAccess(): PhotoAccess {
  const v = process.env.PHOTO_ACCESS;
  return v === "members" || v === "verified" ? v : "public";
}

export function canSeePhoto(viewer: PhotoViewer, owner: PhotoOwner, viewerHasBookingWithOwner = false, access: PhotoAccess = photoAccess()): boolean {
  if (!owner.photo) return false;
  if (viewer?.banned) return false;
  if (viewer && (viewer.id === owner.id || isAdmin(viewer))) return true;
  if (owner.role === "COMPANION") {
    if (access === "public") return true;
    if (access === "members") return !!viewer;
    return viewer?.verificationStatus === "APPROVED";
  }
  // Customers' photos: only to a verified companion they have a booking with.
  return !!viewer && viewer.verificationStatus === "APPROVED" && viewerHasBookingWithOwner;
}

/** URL of the photo endpoint, or null when the viewer may not see it (show the placeholder instead). */
export function photoUrl(viewer: PhotoViewer, owner: PhotoOwner, viewerHasBookingWithOwner = false): string | null {
  return canSeePhoto(viewer, owner, viewerHasBookingWithOwner) ? `/api/photos/${owner.id}?v=${owner.photo!.slice(0, 8)}` : null;
}

/** A photo still waiting for review may be seen only by its owner and the safety team. */
export function canSeePendingPhoto(viewer: PhotoViewer, owner: { id: string; pendingPhoto: string | null }): boolean {
  return !!owner.pendingPhoto && !!viewer && !viewer.banned && (viewer.id === owner.id || isAdmin(viewer));
}

/** The photo on a companion's card: the approved main photo, or else their first extra photo (same "who may see" rule). */
export function cardPhoto(viewer: PhotoViewer, owner: PhotoOwner & { gallery?: { id: string; name: string }[] }): string | null {
  const main = photoUrl(viewer, owner);
  if (main) return main;
  const first = owner.gallery?.[0];
  return first && canSeePhoto(viewer, { id: owner.id, role: owner.role, photo: first.name }) ? `/api/gallery/${first.id}` : null;
}
