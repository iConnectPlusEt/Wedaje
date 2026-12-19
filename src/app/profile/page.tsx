import Link from "next/link";
import { changePasswordAction, logout, requestDeletionAction } from "@/app/actions/auth";
import { InstallAgain } from "@/components/InstallApp";
import { NotificationSettings } from "@/components/NotificationSettings";
import { addGalleryPhotoAction, removeGalleryPhotoAction, saveBasicProfileAction, uploadPhotoAction } from "@/app/actions/profile";
import { Avatar } from "@/components/Avatar";
import { CompanionForm } from "@/components/CompanionForm";
import { PasswordInput } from "@/components/PasswordInput";
import { PhotoInput } from "@/components/PhotoInput";
import { getT } from "@/i18n";
import { requireUser, isAdmin } from "@/lib/auth";
import { MAX_GALLERY_PHOTOS } from "@/lib/constants";
import { db } from "@/lib/db";
import { photoUrl } from "@/lib/photos";
import { profileStrength } from "@/lib/profile-strength";
import { unblockAction } from "@/app/actions/blocks";
import { listMyBlocks } from "@/lib/blocks";
import { ensureInviteCode, inviteLink, invitedCount } from "@/lib/invites";
import { siteUrl } from "@/lib/site";
import { ShareLink } from "@/components/ShareLink";

export const dynamic = "force-dynamic";
export const metadata = { title: "Profile | Wedaj" };

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ complete?: string }> }) {
  const user = await requireUser("/profile");
  const { complete } = await searchParams;
  
  const { t, lang } = await getT();
  const p = user.profile;
  const pendingSrc = user.pendingPhoto ? `/api/photos/${user.id}?pending=1&v=${user.pendingPhoto.slice(0, 8)}` : null;
  const needsVerify = user.verificationStatus === "UNVERIFIED" || user.verificationStatus === "REJECTED";
  const gallery = p ? await db.galleryPhoto.findMany({ where: { userId: user.id }, orderBy: { createdAt: "asc" } }) : [];
  const strength = p ? profileStrength(p, !!(user.photo || user.pendingPhoto), gallery.length) : null;
  const status = { APPROVED: t("pf.idVerified"), PENDING: t("pf.idPending"), REJECTED: t("pf.idRejected") }[user.verificationStatus] ?? t("pf.idNone");
  const texts = { ready: t("ph.ready"), done: t("ph.done"), tap: t("ph.tap"), gallery: t("ph.gallery"), camera: t("ph.camera"), dark: t("photo.dark") };
  const row = "flex justify-between p-4";
  const groupLabel = "px-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted";
  const blocked = await listMyBlocks(user.id);
  const [inviteCode, joined] = await Promise.all([ensureInviteCode(user.id), invitedCount(user.id)]);
  const invite = inviteLink(siteUrl(), inviteCode);

  return (
    <div className="mx-auto max-w-md space-y-4" data-testid="profile-page">
      <section className="card flex items-center gap-4">
        <Avatar name={user.name} hue={p?.avatarHue ?? 200} size={72} src={pendingSrc ?? photoUrl(user, user)} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold [overflow-wrap:normal]">{user.name}</h1>
          <p className={`text-sm ${user.verificationStatus === "APPROVED" ? "text-brand" : "muted"}`}>{status}</p>
          {user.pendingPhoto && <p className="text-xs muted">{t("pf.newPhoto")}</p>}
        </div>
        {p && user.verificationStatus === "APPROVED" && <Link href={`/companions/${user.id}`} className="btn btn-ghost !min-h-0 !px-3 !py-2 text-sm" data-analytics-event="profile_view_public">{t("pf.view")}</Link>}
      </section>

      {needsVerify && <Link href="/verify" className="btn btn-primary w-full" data-analytics-event="profile_verify">{t("pf.verifyMe")}</Link>}

      {user.role === "CUSTOMER" && (complete === "message" || !user.photo || !user.prefsSetAt || user.verificationStatus !== "APPROVED" || user.gender === "UNSPECIFIED") && (
        <section id="message-profile" className="card space-y-3 border-brand/30" data-testid="message-profile-checklist">
          <div><h2 className="text-lg font-bold">{t("setup.messageProfileTitle")}</h2><p className="text-sm muted">{t("setup.messageProfileText")}</p></div>
          <ul className="space-y-2 text-sm">
            <li>{user.verificationStatus === "APPROVED" ? "✓" : "○"} ID check and gender {user.verificationStatus === "APPROVED" ? <span className="muted">· approved</span> : <Link className="font-semibold underline" href="/verify">· complete ID check</Link>}</li>
            <li>{user.photo ? "✓" : "○"} Profile photo {user.photo ? <span className="muted">· safety approved</span> : <Link className="font-semibold underline" href="#basic-profile">· add a photo for review</Link>}</li>
            <li>{user.likes && user.interests && user.prefLanguages ? "✓" : "○"} Activities, interests and languages {user.likes && user.interests && user.prefLanguages ? <span className="muted">· complete</span> : <Link className="font-semibold underline" href="/preferences">· choose your details</Link>}</li>
          </ul>
          <p className="text-xs muted">Your phone number, email, area and budget remain private. Only your approved photo, identity check status, gender, activities, interests and languages are shown to the companion you message.</p>
        </section>
      )}

      <NotificationSettings user={user} t={t} back="/profile" safety={isAdmin(user)} />

      {p && <h2 className={groupLabel}>Your Wedaj listing</h2>}

      {p && <form action={uploadPhotoAction} className="card space-y-3" data-testid="main-photo-form">
        <input type="hidden" name="returnTo" value="/profile" />
        <h2 className="font-semibold">Main profile photo</h2>
        <p className="text-sm muted">Choose a new photo and upload it here. It will replace your current photo after the safety team approves it.</p>
        <PhotoInput name="photo" label={t("cf.changeMain")} hint={t("ph.faceHint")} capture="user" testId="companion-photo" texts={texts} />
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" required className="mt-1" /><span>This is a clear, recent photo of me, and only me.</span></label>
        <button className="btn btn-primary w-full">Upload new main photo</button>
      </form>}

      {strength && (
        <section className="card space-y-2" data-testid="profile-strength">
          <p className="flex justify-between font-bold"><span>{t("pf.strength")}</span><span>{strength.percent}%</span></p>
          <div className="h-2 overflow-hidden rounded bg-line" aria-hidden="true"><div className="h-full bg-brand" style={{ width: `${strength.percent}%` }} /></div>
          {strength.missing.length > 0
            ? <p className="text-sm muted">{t("pf.next")}: {t(strength.missing[0])}. {t("pf.strengthWhy")}</p>
            : <p className="text-sm text-brand">{t("pf.complete")}</p>}
        </section>
      )}

      {p && (
        <section className="card scroll-mt-4 space-y-3" id="gallery" data-testid="gallery-manager">
          <h2 className="text-lg font-bold">{t("pf.photos")} ({gallery.length}/{MAX_GALLERY_PHOTOS})</h2>
          <p className="text-sm muted">{t("pf.photosHelp")}</p>
          {gallery.length > 0 && (
            <ul className="grid grid-cols-3 gap-2">
              {gallery.map((g) => (
                <li key={g.id} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- private, access-checked image */}
                  <img src={`/api/gallery/${g.id}`} alt="" className="aspect-square w-full rounded-xl object-cover" />
                  {g.status === "PENDING" && <span className="absolute bottom-1 left-1 rounded-full bg-white/90 px-2 text-xs">{t("pf.checking")}</span>}
                  <form action={removeGalleryPhotoAction} className="absolute right-1 top-1">
                    <input type="hidden" name="photoId" value={g.id} />
                  <button aria-label="Remove photo" className="h-8 w-8 rounded-full bg-white/90 text-sm" data-analytics-event="profile_remove_photo">✕</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          {gallery.length < MAX_GALLERY_PHOTOS && (
            <form action={addGalleryPhotoAction} className="space-y-2">
              <PhotoInput name="photo" label={t("pf.addPhoto")} testId="gallery-photo" texts={texts} />
              <button className="btn btn-secondary w-full" data-analytics-event="profile_upload_photo">{t("pf.upload")}</button>
            </form>
          )}
        </section>
      )}

      <h2 className="text-lg font-bold">{t("pf.edit")}</h2>
      {p ? (
        <CompanionForm p={p} name={user.name} lang={lang} needsPhoto={false} editing t={t} birthDate={user.birthDate?.toISOString().slice(0, 10)} />
      ) : (
        <form id="basic-profile" action={saveBasicProfileAction} className="card" data-analytics-form="profile">
          <PhotoInput name="photo" label={t("pf.changePhoto")} hint={t("pf.customerPhotoHint")} capture="user" required={false} testId="basic-photo" texts={texts} />
          <div className="field">
            <label className="label" htmlFor="name">{t("su.name")}</label>
            <input id="name" name="name" type="text" required minLength={2} maxLength={40} defaultValue={user.name} />
          </div>
          <button className="btn btn-primary w-full" data-analytics-event="profile_save">{t("cf.save")}</button>
        </form>
      )}

      <h2 className={groupLabel}>More</h2>
      <nav className="card divide-y divide-line !p-0" aria-label="More settings">
        {p && <Link href="/dashboard#free-times" className={row}>{t("pf.free")} <span aria-hidden="true">›</span></Link>}
        {p && <Link href="/dashboard#boundaries" className={row}>{t("pf.boundaries")} <span aria-hidden="true">›</span></Link>}
        <Link href="/dashboard" className={row}>{t("pf.bookings")} <span aria-hidden="true">›</span></Link>
        {!p && <Link href="/become-companion" className={row}>{t("pf.becomeCompanion")} <span aria-hidden="true">›</span></Link>}
        {isAdmin(user) && <Link href="/admin" className={row}>{t("pf.admin")} <span aria-hidden="true">›</span></Link>}
        <Link href="/safety" className={row}>{t("pf.safety")} <span aria-hidden="true">›</span></Link>
        {user.role !== "COMPANION" && <Link href="/preferences" className={row} data-testid="profile-prefs">✨ {t("pref.row")} <span aria-hidden="true">›</span></Link>}
        <Link href="/how-it-works" className={row} data-testid="profile-how">{t("nav.how")} <span aria-hidden="true">›</span></Link>
        <InstallAgain label={t("app.installRow")} className={`${row} w-full text-left`} />
      </nav>

      <section className="card space-y-2" id="invite" data-testid="invite-card">
        <h2 className="text-lg font-bold">{t("inv.title")}</h2>
        <p className="text-sm muted">{t("inv.text")}</p>
        <p className="flex items-center justify-between gap-2 rounded-xl bg-soft px-3 py-2">
          <span className="min-w-0 break-all text-sm" data-testid="invite-link">{invite}</span>
          <strong className="shrink-0 font-mono tracking-widest" data-testid="invite-code">{inviteCode}</strong>
        </p>
        <ShareLink url={invite} text={t("inv.share")} label={t("inv.button")} copied={t("inv.copied")} testId="invite-share" />
        <p className="text-sm" data-testid="invite-count">{t("inv.count").replace("{n}", String(joined))}</p>
      </section>

      <h2 className={groupLabel}>Account</h2>

      {blocked.length > 0 && (
        <details className="card scroll-mt-4" id="blocked" data-testid="blocked-people">
          <summary className="cursor-pointer font-semibold">Blocked people ({blocked.length})</summary>
          <ul className="mt-3 divide-y divide-line">
            {blocked.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-2">
                <span>{b.name}</span>
                <form action={unblockAction}>
                  <input type="hidden" name="otherId" value={b.id} />
                  <button className="btn btn-ghost !min-h-0 !py-1.5 text-sm" data-testid="unblock">Unblock</button>
                </form>
              </li>
            ))}
          </ul>
        </details>
      )}

      <details className="card scroll-mt-4" id="password" data-testid="change-password">
        <summary className="cursor-pointer font-semibold">{t("pf.password")}</summary>
        <form action={changePasswordAction} className="mt-3">
          <PasswordInput id="current" name="current" label={t("pf.currentPassword")} show={t("su.show")} autoComplete="current-password" minLength={1} />
          <PasswordInput id="new-password" name="password" label={t("pf.newPassword")} show={t("su.show")} autoComplete="new-password" />
          <button className="btn btn-secondary w-full">{t("pf.password")}</button>
        </form>
      </details>

      <form action={logout}>
        <button className="btn btn-ghost w-full" data-testid="logout" data-analytics-event="profile_logout">{t("pf.logout")}</button>
      </form>

      <form action={requestDeletionAction}>
        <button className="w-full py-2 text-sm text-muted underline" data-testid="delete-request" data-analytics-event="profile_delete_request">{t("pf.deleteRequest")}</button>
      </form>
    </div>
  );
}
