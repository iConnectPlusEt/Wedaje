// Who may see whose profile photo. Pure function, unit tested.
// - Visitors who are not logged in, or not yet ID-verified, never get real photos (stops scraping and stalking).
// - Verified members see approved companion photos, so they know who they are meeting.
// - A customer's photo is shown only to companions who have a booking with that customer (two-way safety).
// - People always see their own photo; the safety team sees every photo.

export type PhotoViewer = { id: string; role: string; verificationStatus: string; banned?: boolean } | null;
export type PhotoOwner = { id: string; role: string; photo: string | null }; // `photo` only ever holds an APPROVED photo

export function canSeePhoto(viewer: PhotoViewer, owner: PhotoOwner, viewerHasBookingWithOwner = false): boolean {
  if (!owner.photo) return false;
  if (!viewer || viewer.banned) return false;
  if (viewer.id === owner.id || viewer.role === "ADMIN") return true;
  if (viewer.verificationStatus !== "APPROVED") return false;
  if (owner.role === "COMPANION") return true;
  return viewerHasBookingWithOwner;
}

/** URL of the photo endpoint, or null when the viewer may not see it (show the placeholder instead). */
export function photoUrl(viewer: PhotoViewer, owner: PhotoOwner, viewerHasBookingWithOwner = false): string | null {
  return canSeePhoto(viewer, owner, viewerHasBookingWithOwner) ? `/api/photos/${owner.id}?v=${owner.photo!.slice(0, 8)}` : null;
}

/** A photo still waiting for review may be seen only by its owner and the safety team. */
export function canSeePendingPhoto(viewer: PhotoViewer, owner: { id: string; pendingPhoto: string | null }): boolean {
  return !!owner.pendingPhoto && !!viewer && !viewer.banned && (viewer.id === owner.id || viewer.role === "ADMIN");
}
