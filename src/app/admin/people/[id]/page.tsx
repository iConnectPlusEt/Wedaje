// Safety team: one person's full profile, their ID check, photos and history, with approve / not approve / ban.
import Link from "next/link";
import { notFound } from "next/navigation";
import { copyApprovedPhotoAction, listingAction, profileDecisionAction, reviewPhotoAction, reviewVerificationAction, userAction } from "@/app/actions/admin";
import { Avatar } from "@/components/Avatar";
import { StatusBadge } from "@/components/StatusBadge";
import { isAdmin, requireAdmin } from "@/lib/auth";
import { CATEGORIES, ageOn, type CategoryKey } from "@/lib/constants";
import { db } from "@/lib/db";
import { STATUS_LABEL, STATUS_STYLE } from "@/lib/people";
import { formatEtb } from "@/lib/pricing";
import { formatAddis } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = { title: "Person | Wedaj" };

const list = (s: string | null | undefined) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-3 border-t border-line py-2 first:border-0">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/people/${encodeURIComponent(id)}`);
  const u = await db.user.findUnique({
    where: { id },
    include: {
      profile: true,
      verifications: { orderBy: { createdAt: "desc" }, take: 5 },
      gallery: { where: { status: { not: "REMOVED" } }, orderBy: { createdAt: "asc" } },
      reviewsReceived: { orderBy: { createdAt: "desc" }, take: 5, include: { author: { select: { name: true } } } },
    },
  });
  if (!u || isAdmin(u)) notFound();
  const [bookings, reports, alerts, upcoming, blockedBy, blocking, invitedCount, inviter] = await Promise.all([
    db.booking.findMany({ where: { OR: [{ customerId: id }, { companionId: id }] }, orderBy: { createdAt: "desc" }, take: 8, include: { customer: { select: { name: true } }, companion: { select: { name: true } } } }),
    db.report.count({ where: { booking: { OR: [{ customerId: id }, { companionId: id }] } } }),
    db.safetyAlert.count({ where: { booking: { OR: [{ customerId: id }, { companionId: id }] } } }),
    db.booking.findMany({
      where: {
        AND: [
          { OR: [{ customerId: id }, { companionId: id }] },
          { status: { in: ["REQUESTED", "ACCEPTED", "PAID", "IN_PROGRESS"] } },
          { OR: [{ status: "IN_PROGRESS" }, { startAt: { gte: new Date() } }] },
        ],
      },
      orderBy: { startAt: "asc" }, include: { customer: { select: { name: true } }, companion: { select: { name: true } } },
    }),
    db.block.count({ where: { blockedId: id } }),
    db.block.count({ where: { blockerId: id } }),
    db.user.count({ where: { invitedById: id } }),
    u.invitedById ? db.user.findUnique({ where: { id: u.invitedById }, select: { id: true, name: true } }) : null,
  ]);
  const photoSources = u.role === "COMPANION" && !u.photo && !u.pendingPhoto && u.verificationStatus === "APPROVED"
    ? await db.user.findMany({
        where: { id: { not: id }, role: "COMPANION", verificationStatus: "APPROVED", banned: false, photoStatus: "APPROVED", photo: { not: null } },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      })
    : [];
  const back = `/admin/people/${u.id}`;
  const pending = u.verifications.find((v) => v.status === "PENDING");
  const status = u.banned ? "BANNED" : u.verificationStatus;
  const friend = u.role === "COMPANION";
  const p = u.profile;
  const photoSrc = u.photo ? `/api/photos/${u.id}?v=${u.photo.slice(0, 8)}` : null;
  const pendingSrc = u.pendingPhoto ? `/api/photos/${u.id}?pending=1&v=${u.pendingPhoto.slice(0, 8)}` : null;
  const rating = u.reviewsReceived.length ? (u.reviewsReceived.reduce((s, r) => s + r.stars, 0) / u.reviewsReceived.length).toFixed(1) : null;
  const small = "btn !min-h-0 !py-2";

  return (
    <div className="mx-auto max-w-3xl space-y-5" data-testid="person-admin">
      <Link href="/admin/people" className="text-sm text-brand underline">All people</Link>

      <header className="flex items-center gap-4">
        <Avatar name={u.name} hue={p?.avatarHue ?? 200} size={72} src={photoSrc} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold">{u.name}</h1>
          <p className="text-sm text-muted">{friend ? "Local friend" : "Customer"} · joined {formatAddis(u.createdAt)}{u.lastActiveAt ? ` · last seen ${formatAddis(u.lastActiveAt)}` : ""}</p>
        </div>
        <span className={`pill ${STATUS_STYLE[status] ?? "bg-soft"}`} data-testid="person-status">{STATUS_LABEL[status] ?? status}</span>
      </header>

      {/* The decision comes first: it is why the admin opened this page. */}
      <section className="card space-y-3" data-testid="person-decision">
        <h2 className="text-lg font-semibold">Approval</h2>
        {pending ? (
          <>
            <p className="text-sm">{u.name} sent their ID on {formatAddis(pending.createdAt)} ({pending.idType === "PASSPORT" ? "passport" : "Fayda ID"}). Approve only if all three show the same person, the selfie shows the code{u.birthDate ? ` and the ID says they were born on ${u.birthDate.toISOString().slice(0, 10)} (age ${ageOn(u.birthDate)})` : ""}. Reject anyone under 18.</p>
{/* The live-selfie code: the selfie must show it written on paper. */}
            <p className="rounded-xl bg-accent-soft p-3 text-sm" data-testid="live-code-check">
              {pending.liveCode
                ? <>The selfie must show the code <strong className="text-lg tabular-nums tracking-wider">{pending.liveCode}</strong> written on paper, next to their face. No code or a different code: <strong>Disapprove</strong>.</>
                : <>Sent before selfie codes were used: if you are not sure the selfie is new, ask for a short video call.</>}
            </p>
            <div className="grid grid-cols-3 gap-2" data-testid="id-compare">
              {[
                { label: "Selfie", src: pending.selfie ? `/api/admin/verification-image/${pending.selfie}` : null },
                { label: "Profile photo", src: pendingSrc ?? photoSrc },
                { label: "ID", src: pending.idImage ? `/api/admin/verification-image/${pending.idImage}` : null },
              ].map((i) => (
                <a key={i.label} href={i.src ?? undefined} target="_blank" rel="noreferrer" className="block text-center text-xs">
                  {i.src ? (
                    // eslint-disable-next-line @next/next/no-img-element -- private, access-checked image
                    <img src={i.src} alt={`${i.label} of ${u.name}`} className="aspect-square w-full rounded-xl bg-soft object-cover" />
                  ) : <span className="flex aspect-square w-full items-center justify-center rounded-xl bg-soft text-muted">None</span>}
                  <span className="mt-1 block font-semibold">{i.label}</span>
                </a>
              ))}
            </div>
            <p className="text-sm text-muted">Images submitted under the previous consent are deleted after this decision. Newly consented images are kept privately until account deletion. Opening an image is logged.</p>
            <form action={reviewVerificationAction} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="verificationId" value={pending.id} />
              <input type="hidden" name="back" value={back} />
              <label htmlFor="v-note" className="sr-only">Note</label>
              <input id="v-note" name="note" placeholder="Note (optional)" className="flex-1" />
              <button name="decision" value="approve" className={`${small} btn-primary`}>Approve</button>
              <button name="decision" value="reject" className={`${small} btn-danger`}>Disapprove</button>
            </form>
          </>
        ) : (
          <>
            <p className="text-sm">
              {status === "APPROVED" && (friend
                ? !p ? "ID approved, but they have not finished a local friend profile yet, so they are not visible in search. They need to complete their profile first."
                  : !p.available ? "ID approved, but this profile is hidden from search. They need to resume bookings before customers can find them."
                  : "ID approved and this profile is set to appear in search."
                : "Approved: they can book and message local friends.")}
              {status === "UNVERIFIED" && "They have not sent their ID yet. Until they do, or you approve them here, they can't " + (friend ? "be booked." : "book.")}
              {status === "REJECTED" && "Not approved. They can send their ID again from their profile."}
              {status === "BANNED" && "Banned: they can't use Wedaj. Approval changes nothing until you unban them."}
            </p>
            <form action={profileDecisionAction} className="space-y-3">
              <input type="hidden" name="userId" value={u.id} />
              <input type="hidden" name="back" value={back} />
              {u.verificationStatus !== "APPROVED" && (
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" name="confirmed" className="mt-1" />
                  <span>I checked who this person is another way (I met them, or saw their ID on a video call) and they are 18 or older.</span>
                </label>
              )}
              <div className="flex flex-wrap gap-2">
                {u.verificationStatus !== "APPROVED" && <button name="decision" value="approve" className={`${small} btn-primary`}>Approve</button>}
                {u.verificationStatus !== "REJECTED" && <button name="decision" value="reject" className={`${small} btn-danger`}>Disapprove</button>}
              </div>
            </form>
          </>
        )}
        {upcoming.length > 0 && (
          <div className="rounded-xl bg-accent-soft p-3 text-sm" data-testid="person-upcoming">
            <p className="font-semibold">{upcoming.length} upcoming meeting{upcoming.length === 1 ? "" : "s"}. Disapproving or banning does not cancel {upcoming.length === 1 ? "it" : "them"}:</p>
            <ul className="mt-1 space-y-1">
              {upcoming.map((b) => (
                <li key={b.id}><Link href={`/bookings/${b.id}`} className="text-brand underline">{formatAddis(b.startAt)}</Link>, {b.customer.name} with {b.companion.name}. Call the other person if it should not go ahead.</li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          <form action={userAction} className="flex flex-wrap gap-2">
            <input type="hidden" name="userId" value={u.id} />
            <input type="hidden" name="back" value={back} />
            <button name="action" value="strike" className={`${small} btn-ghost`}>Add strike ({u.strikes})</button>
            {u.banned
              ? <button name="action" value="unban" className={`${small} btn-secondary`}>Unban</button>
              : <button name="action" value="ban" className={`${small} btn-danger`}>Ban</button>}
          </form>
          {friend && p && (
            <form action={listingAction}>
              <input type="hidden" name="userId" value={u.id} />
              <input type="hidden" name="back" value={back} />
              <input type="hidden" name="show" value={p.available ? "0" : "1"} />
              <button className={`${small} btn-ghost`}>{p.available ? "Hide from search" : "Show in search"}</button>
            </form>
          )}
        </div>
      </section>

      {pendingSrc && !pending && (
        <section className="card flex flex-wrap items-center gap-3" data-testid="person-photo">
          {/* eslint-disable-next-line @next/next/no-img-element -- private, access-checked image */}
          <img src={pendingSrc} alt={`New photo of ${u.name}`} className="h-24 w-24 rounded-xl object-cover" />
          <p className="min-w-0 flex-1 text-sm">New profile photo. Approve only a clear photo of the same person. No sunglasses, groups, children or suggestive photos.</p>
          <form action={reviewPhotoAction} className="flex gap-2">
            <input type="hidden" name="userId" value={u.id} />
            <input type="hidden" name="back" value={back} />
            <button name="decision" value="approve" className={`${small} btn-primary`}>Approve photo</button>
            <button name="decision" value="reject" className={`${small} btn-danger`}>Reject photo</button>
          </form>
        </section>
      )}

      {photoSources.length > 0 && (
        <section className="card space-y-3" data-testid="copy-approved-photo">
          <div>
            <h2 className="text-lg font-semibold">Connect an approved photo</h2>
            <p className="text-sm text-muted">Use this only when both approved accounts belong to the same person. The copied photo stays approved and is stored without image metadata.</p>
          </div>
          <form action={copyApprovedPhotoAction} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="userId" value={u.id} />
            <input type="hidden" name="back" value={back} />
            <label className="min-w-48 flex-1 text-sm">
              Approved photo from
              <select name="sourceId" required className="mt-1 w-full">
                <option value="">Choose an account</option>
                {photoSources.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}
              </select>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="samePerson" required className="mt-1" />
              <span>I confirmed these accounts belong to the same person.</span>
            </label>
            <button className={`${small} btn-primary`}>Connect photo</button>
          </form>
        </section>
      )}

      <section className="card">
        <h2 className="mb-1 text-lg font-semibold">Details</h2>
        <dl className="text-sm">
          <Row label="Phone">{u.phone ? <a href={`tel:${u.phone}`} className="text-brand underline">{u.phone}</a> : "–"}</Row>
          <Row label="Email">{u.email ?? "–"}</Row>
          <Row label="Born">{u.birthDate ? `${u.birthDate.toISOString().slice(0, 10)} (age ${ageOn(u.birthDate)})` : "Not given"}</Row>
          <Row label="Gender">{u.gender === "UNSPECIFIED" ? "Not given" : u.gender.toLowerCase()}</Row>
          <Row label="Language">{u.language === "am" ? "Amharic" : "English"}</Row>
          <Row label="Trusted contact">{u.trustedContact ?? "–"}</Row>
          <Row label="Telegram alerts">{u.telegramChatId ? "Connected" : "Not connected"}</Row>
          <Row label="Blocks"><span data-testid="person-blocks">Blocked by {blockedBy} {blockedBy === 1 ? "person" : "people"} · has blocked {blocking}</span></Row>
          <Row label="Invites">{inviter ? <>Invited by <Link href={`/admin/people/${inviter.id}`} className="text-brand underline">{inviter.name}</Link> · </> : null}invited {invitedCount} {invitedCount === 1 ? "person" : "people"}</Row>
          <Row label="Safety record">{u.strikes} strike{u.strikes === 1 ? "" : "s"} · {reports} report{reports === 1 ? "" : "s"} · {alerts} alert{alerts === 1 ? "" : "s"} on their bookings</Row>
        </dl>
      </section>

      {friend && p && (
        <section className="card" data-testid="person-profile">
          <h2 className="mb-1 text-lg font-semibold">Local friend profile</h2>
          {p.headline && <p className="font-semibold">{p.headline}</p>}
          <p className="my-2 whitespace-pre-line text-sm">{p.bio || <span className="text-muted">No bio yet.</span>}</p>
          <dl className="text-sm">
            <Row label="Price">{formatEtb(p.hourlyRate)} an hour</Row>
            <Row label="Activities">{list(p.categories).map((c) => CATEGORIES[c as CategoryKey]?.label ?? c).join(", ") || "–"}</Row>
            <Row label="Languages">{list(p.languages).join(", ") || "–"}</Row>
            <Row label="Areas">{list(p.areas).join(", ") || "–"}</Row>
            <Row label="Work or study">{p.occupation || "–"}</Row>
            <Row label="Interests">{list(p.interests).join(", ") || "–"}</Row>
            <Row label="Boundaries">{[p.womenOnly && "Women only", p.daytimeOnly && "Daytime only", p.maxHours && `At most ${p.maxHours} hours`].filter(Boolean).join(" · ") || "None set"}</Row>
            <Row label="In search">{p.available ? "Shown" : "Hidden"}</Row>
            <Row label="Rating">{rating ? `${rating} / 5 from ${u.reviewsReceived.length} recent reviews` : "No reviews yet"}</Row>
          </dl>
          {u.gallery.length > 0 && (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {u.gallery.map((g) => (
                // eslint-disable-next-line @next/next/no-img-element -- private, access-checked image
                <img key={g.id} src={`/api/gallery/${g.id}`} alt={`Extra photo of ${u.name}`} className="aspect-square w-full rounded-xl bg-soft object-cover" />
              ))}
            </div>
          )}
        </section>
      )}

      <section className="card !p-0">
        <h2 className="px-4 pt-4 text-lg font-semibold">Latest bookings</h2>
        {bookings.length === 0 ? <p className="px-4 pb-4 pt-1 text-sm text-muted">No bookings yet.</p> : (
          <ul className="mt-2">
            {bookings.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2 text-sm">
                <Link href={`/bookings/${b.id}`} className="text-brand underline">{formatAddis(b.startAt)}</Link>
                <span className="min-w-0 flex-1">{b.customer.name} with {b.companion.name} · {CATEGORIES[b.category as CategoryKey]?.label ?? b.category}</span>
                <StatusBadge status={b.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {u.verifications.some((v) => v.status !== "PENDING") && (
        <section className="card">
          <h2 className="mb-1 text-lg font-semibold">ID check history</h2>
          <ul className="text-sm">
            {u.verifications.filter((v) => v.status !== "PENDING").map((v) => (
              <li key={v.id} className="border-t border-line py-2 first:border-0">
                {formatAddis(v.createdAt)}: {v.status === "APPROVED" ? "approved" : "not approved"}{v.reviewedAt ? ` on ${formatAddis(v.reviewedAt)}` : ""}{v.note ? `. Note: ${v.note}` : ""}
                {v.idImage || v.selfie ? <div className="mt-2 flex flex-wrap gap-3"><span className="text-xs text-muted">Retained with consent</span>{v.idImage && <a className="text-brand underline" href={`/api/admin/verification-image/${v.idImage}`} target="_blank" rel="noreferrer">Open {v.idType === "PASSPORT" ? "passport" : "Fayda ID"}</a>}{v.selfie && <a className="text-brand underline" href={`/api/admin/verification-image/${v.selfie}`} target="_blank" rel="noreferrer">Open selfie</a>}</div> : <p className="text-xs text-muted">Images were removed under the consent given at submission.</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
