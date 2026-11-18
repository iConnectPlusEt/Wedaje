import { removePhotoAction, uploadPhotoAction } from "@/app/actions/profile";
import { Avatar } from "@/components/Avatar";
import { Notice } from "@/components/Notice";
import { requireUser } from "@/lib/auth";
import { photoUrl } from "@/lib/photos";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your photo | Wedaj" };

const STATUS: Record<string, string> = {
  NONE: "You have no photo yet.",
  PENDING: "Your new photo is waiting for the safety team to check it. Only you can see it until then.",
  APPROVED: "Approved. Verified members can see it.",
  REJECTED: "Not approved. Please upload a clear, recent photo of your face (no sunglasses, no group photos).",
};

export default async function PhotoPage({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
  const user = await requireUser("/photo");
  const sp = await searchParams;
  const src = photoUrl(user, user);
  const pendingSrc = user.pendingPhoto ? `/api/photos/${user.id}?pending=1&v=${user.pendingPhoto.slice(0, 8)}` : null;
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Your profile photo</h1>
      <Notice error={sp.error} notice={sp.notice} />
      <div className="card flex items-center gap-4">
        <Avatar name={user.name} hue={user.profile?.avatarHue ?? 200} size={96} src={src} />
        {pendingSrc && <Avatar name={user.name} hue={200} size={96} src={pendingSrc} />}
        <p data-testid="photo-status">{STATUS[user.photoStatus] ?? STATUS.NONE}</p>
      </div>
      <ul className="card list-disc space-y-1 pl-8 text-sm">
        <li>Use a clear, recent photo of your face. The safety team compares it with your ID selfie.</li>
        <li>Who sees it: only logged-in members whose ID is verified. Visitors never see real photos.</li>
        <li>Customers&apos; photos are shown only to companions they book.</li>
      </ul>
      <form action={uploadPhotoAction} className="card space-y-3">
        <label className="label" htmlFor="photo">Photo (JPG, PNG or WebP, up to 4 MB)</label>
        <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required />
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="consent" required className="mt-1" />
          <span>This is a clear, recent photo of me, and only me.</span>
        </label>
        <button className="btn btn-primary w-full">Upload photo</button>
      </form>
      {(user.photo || user.pendingPhoto) && (
        <form action={removePhotoAction}>
          <button className="btn btn-ghost w-full">Remove my photo</button>
        </form>
      )}
    </div>
  );
}
