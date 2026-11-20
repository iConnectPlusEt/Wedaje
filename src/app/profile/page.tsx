import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { addGalleryPhotoAction, removeGalleryPhotoAction, saveBasicProfileAction } from "@/app/actions/profile";
import { db } from "@/lib/db";
import { MAX_GALLERY_PHOTOS } from "@/lib/constants";
import { profileStrength } from "@/lib/profile-strength";
import { Avatar } from "@/components/Avatar";
import { CompanionForm } from "@/components/CompanionForm";
import { Notice } from "@/components/Notice";
import { PhotoInput } from "@/components/PhotoInput";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { photoUrl } from "@/lib/photos";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile | Wedaj" };

const VERIFY: Record<string, string> = {
  APPROVED: "✓ ID verified",
  PENDING: "⏳ ID being checked",
  REJECTED: "ID not approved",
  UNVERIFIED: "ID not verified yet",
};

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
  const user = await requireUser("/profile");
  const { error, notice } = await searchParams;
  const { lang } = await getT();
  const p = user.profile;
  const pendingSrc = user.pendingPhoto ? `/api/photos/${user.id}?pending=1&v=${user.pendingPhoto.slice(0, 8)}` : null;
  const gallery = p ? await db.galleryPhoto.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }) : [];
  const strength = p ? profileStrength(p, !!(user.photo || user.pendingPhoto), gallery.length) : null;
  const needsVerify = user.verificationStatus === "UNVERIFIED" || user.verificationStatus === "REJECTED";

  return (
    <div className="mx-auto max-w-md space-y-4" data-testid="profile-page">
      <section className="card flex items-center gap-4">
        <Avatar name={user.name} hue={p?.avatarHue ?? 200} size={72} src={pendingSrc ?? photoUrl(user, user)} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold [overflow-wrap:normal]">{user.name}</h1>
          <p className={`text-sm ${user.verificationStatus === "APPROVED" ? "text-brand" : "muted"}`}>{VERIFY[user.verificationStatus] ?? VERIFY.UNVERIFIED}</p>
          {user.pendingPhoto && <p className="text-xs muted">New photo waiting for a check</p>}
        </div>
        {p && user.verificationStatus === "APPROVED" && <Link href={`/companions/${user.id}`} className="btn btn-ghost !min-h-0 !px-3 !py-2 text-sm">View</Link>}
      </section>

      {needsVerify && <Link href="/verify" className="btn btn-primary w-full">Verify my ID</Link>}
      <Notice error={error} notice={notice} />

      {strength && (
        <section className="card space-y-2" data-testid="profile-strength">
          <p className="flex justify-between font-bold"><span>Profile strength</span><span>{strength.percent}%</span></p>
          <div className="h-2 overflow-hidden rounded bg-line" aria-hidden="true"><div className="h-full bg-brand" style={{ width: `${strength.percent}%` }} /></div>
          {strength.missing.length > 0
            ? <p className="text-sm muted">Next: {strength.missing[0]}. Full profiles show first in search and get more requests.</p>
            : <p className="text-sm text-brand">Your profile is complete. It shows first in search.</p>}
        </section>
      )}

      {p && (
        <section className="card space-y-3" id="gallery" data-testid="gallery-manager">
          <h2 className="text-lg font-bold">Your photos ({gallery.length}/{MAX_GALLERY_PHOTOS})</h2>
          <p className="text-sm muted">Show yourself at cafés, walks and places in Addis. The safety team checks each one first.</p>
          {gallery.length > 0 && (
            <ul className="grid grid-cols-3 gap-2">
              {gallery.map((g) => (
                <li key={g.id} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- private, access-checked image */}
                  <img src={`/api/gallery/${g.id}`} alt="" className="aspect-square w-full rounded-xl object-cover" />
                  {g.status === "PENDING" && <span className="absolute left-1 top-1 rounded-full bg-white/90 px-2 text-xs">Checking</span>}
                  <form action={removeGalleryPhotoAction} className="absolute right-1 top-1">
                    <input type="hidden" name="photoId" value={g.id} />
                    <button aria-label="Remove photo" className="h-7 w-7 rounded-full bg-white/90 text-sm">✕</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          {gallery.length < MAX_GALLERY_PHOTOS && (
            <form action={addGalleryPhotoAction} className="space-y-2">
              <PhotoInput name="photo" label="Add a photo" hint="Tap to take or choose one" testId="gallery-photo" />
              <button className="btn btn-secondary w-full">Upload photo</button>
            </form>
          )}
        </section>
      )}

      <h2 className="text-lg font-bold">Edit profile</h2>
      {p ? (
        <CompanionForm p={p} name={user.name} lang={lang} needsPhoto={false} editing />
      ) : (
        <form action={saveBasicProfileAction} className="card">
          <PhotoInput name="photo" label="Change your photo" hint="Only companions you book can see it." capture="user" required={false} testId="basic-photo" />
          <div className="field">
            <label className="label" htmlFor="name">First name</label>
            <input id="name" name="name" type="text" required minLength={2} maxLength={40} defaultValue={user.name} />
          </div>
          <button className="btn btn-primary w-full">Save changes</button>
        </form>
      )}

      <nav className="card divide-y divide-line !p-0" aria-label="More settings">
        {p && <Link href="/dashboard#free-times" className="flex justify-between p-4">When I&apos;m free <span aria-hidden="true">›</span></Link>}
        {p && <Link href="/dashboard#boundaries" className="flex justify-between p-4">My boundaries <span aria-hidden="true">›</span></Link>}
        <Link href="/dashboard" className="flex justify-between p-4">My bookings <span aria-hidden="true">›</span></Link>
        {!p && <Link href="/become-companion" className="flex justify-between p-4">Become a companion <span aria-hidden="true">›</span></Link>}
        {user.role === "ADMIN" && <Link href="/admin" className="flex justify-between p-4">Safety team (admin) <span aria-hidden="true">›</span></Link>}
        <Link href="/safety" className="flex justify-between p-4">Safety help <span aria-hidden="true">›</span></Link>
      </nav>

      <form action={logout}>
        <button className="btn btn-ghost w-full" data-testid="logout">Log out</button>
      </form>
    </div>
  );
}
