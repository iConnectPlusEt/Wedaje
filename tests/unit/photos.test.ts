import { describe, expect, it } from "vitest";
import { canSeePendingPhoto, canSeePhoto, photoUrl } from "@/lib/photos";

const companion = { id: "c1", role: "COMPANION", photo: "abc.jpg" };
const customer = { id: "u1", role: "CUSTOMER", photo: "def.jpg" };
const verified = { id: "v1", role: "CUSTOMER", verificationStatus: "APPROVED" };
const unverified = { id: "v2", role: "CUSTOMER", verificationStatus: "UNVERIFIED" };
const verifiedCompanion = { id: "c2", role: "COMPANION", verificationStatus: "APPROVED" };
const admin = { id: "a1", role: "ADMIN", verificationStatus: "APPROVED" };

describe("canSeePhoto", () => {
  it("PHOTO_ACCESS=verified hides companion photos from visitors and unverified members", () => {
    expect(canSeePhoto(null, companion, false, "verified")).toBe(false);
    expect(canSeePhoto(unverified, companion, false, "verified")).toBe(false);
    expect(canSeePhoto(verified, companion, false, "verified")).toBe(true);
  });
  it("PHOTO_ACCESS=members shows companion photos to anyone logged in", () => {
    expect(canSeePhoto(null, companion, false, "members")).toBe(false);
    expect(canSeePhoto(unverified, companion, false, "members")).toBe(true);
  });
  it("PHOTO_ACCESS=public (default) shows approved companion photos to everyone, but never customer photos", () => {
    expect(canSeePhoto(null, companion, false, "public")).toBe(true);
    expect(canSeePhoto(null, customer, false, "public")).toBe(false);
    expect(canSeePhoto(unverified, customer, true, "public")).toBe(false);
  });
  it("shows approved companion photos to verified members", () => {
    expect(canSeePhoto(verified, companion)).toBe(true);
  });
  it("keeps photos waiting for review private to the owner and the safety team", () => {
    const owner = { id: "c1", pendingPhoto: "new.jpg" };
    expect(canSeePendingPhoto({ ...verified, id: "c1" }, owner)).toBe(true);
    expect(canSeePendingPhoto(admin, owner)).toBe(true);
    expect(canSeePendingPhoto(verified, owner)).toBe(false);
    expect(canSeePendingPhoto(null, owner)).toBe(false);
    expect(canSeePendingPhoto(admin, { id: "c1", pendingPhoto: null })).toBe(false);
  });
  it("shows a customer's photo only to a companion with a booking with them", () => {
    expect(canSeePhoto(verifiedCompanion, customer)).toBe(false);
    expect(canSeePhoto(verifiedCompanion, customer, true)).toBe(true);
  });
  it("always shows your own photo and lets the safety team see all, but not to banned viewers", () => {
    expect(canSeePhoto({ ...unverified, id: "c1" }, companion)).toBe(true);
    expect(canSeePhoto(admin, customer)).toBe(true);
    expect(canSeePhoto({ ...verified, banned: true }, companion)).toBe(false);
  });
  it("has nothing to show without a photo, and builds a cache-busting URL", () => {
    expect(canSeePhoto(admin, { ...companion, photo: null })).toBe(false);
    expect(photoUrl(verified, companion)).toBe("/api/photos/c1?v=abc.jpg");
    expect(photoUrl(null, { ...companion, photo: null })).toBeNull();
  });
});
