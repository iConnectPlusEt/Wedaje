import { cookies } from "next/headers";
import Link from "next/link";
import { checkPlaceAction, createVenueAction, reviewPhotoAction, reviewGalleryPhotoAction, resetPasswordAction, markFeesPaidAction, markConciergeHandledAction, toggleVenueAction, paymentAction, reportStatusAction, resolveAlertAction, reviewVerificationAction, userAction } from "@/app/actions/admin";
import { MapPicker } from "@/components/MapPicker";
import { googleMapsLink } from "@/lib/geo";
import { feeSummary, wedajTelebirr } from "@/lib/fees";
import { StatusBadge } from "@/components/StatusBadge";
import { requireUser, isAdmin } from "@/lib/auth";
import { logoutTo } from "@/app/actions/auth";
import { sweepMissedCheckins } from "@/lib/bookings";
import { telegramBot } from "@/lib/settings";
import { REPORT_REPLY_MINUTES, ageOn } from "@/lib/constants";
import { db } from "@/lib/db";
import { formatAddis } from "@/lib/time";
import { formatEtb } from "@/lib/pricing";
import { loadOverview, parseRange } from "@/lib/admin-stats";
import { AdminOverview } from "@/components/admin/Overview";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const me = await requireUser("/admin");
  if (!isAdmin(me)) {
    // Logged in, but not with the safety-team account: say so instead of silently going home.
    return (
      <div className="mx-auto max-w-md space-y-4" data-testid="not-admin">
        <h1 className="text-2xl font-bold">Safety team page</h1>
        <p className="card">
          You&apos;re logged in as <strong>{me.name}</strong> ({me.phone ?? me.email}). This account isn&apos;t the safety-team (admin) account.
          Log out, then log in with the admin account.
        </p>
        <form action={logoutTo}>
          <input type="hidden" name="next" value="/admin" />
          <button className="btn btn-primary w-full">Log out and log in as admin</button>
        </form>
        <Link href="/" className="btn btn-ghost w-full">Back to Wedaj</Link>
      </div>
    );
  }
  
  await sweepMissedCheckins();
  const telegram = await telegramBot();
  const overview = await loadOverview(parseRange((await searchParams).range));

  const [rawAlerts, verifications, reports, payments, users, flagged, venues, photos, badAnswers, gallery, helpLogs, resetLogs, unpaidFees, paidThisMonth] = await Promise.all([
    db.safetyAlert.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "desc" }, include: { user: true, booking: { include: { venue: true } } } }),
    db.verification.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, include: { user: true } }),
    db.report.findMany({ where: { status: { not: "RESOLVED" } }, orderBy: { createdAt: "asc" }, include: { reporter: true, booking: { include: { payment: true } } } }),
    db.payment.findMany({ where: { status: { in: ["PENDING", "HELD", "FROZEN"] } }, orderBy: { updatedAt: "desc" }, include: { booking: { include: { customer: true, companion: true } } } }),
    db.user.findMany({ where: { role: { not: "ADMIN" } }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.message.findMany({ where: { OR: [{ flagged: true }, { blocked: true }] }, orderBy: { createdAt: "desc" }, take: 15, include: { sender: true } }),
    db.venue.findMany({ orderBy: [{ safeVenue: "desc" }, { createdAt: "desc" }] }),
    db.user.findMany({ where: { pendingPhoto: { not: null } }, orderBy: { createdAt: "asc" }, take: 30 }),
    db.review.findMany({
      where: { createdAt: { gte: new Date(Date.now() - 30 * 86400000) }, OR: [{ onTime: false }, { paidAsAgreed: false }, { feltSafe: false }] },
      orderBy: { createdAt: "desc" }, take: 30, include: { author: true, target: true },
    }),
    db.galleryPhoto.findMany({ where: { OR: [{ status: "PENDING" }, { reportedAt: { not: null } }] }, orderBy: { createdAt: "asc" }, take: 40, include: { user: true } }),
    db.auditLog.findMany({ where: { action: "password.help", createdAt: { gte: new Date(Date.now() - 7 * 86400000) } }, orderBy: { createdAt: "asc" } }),
    db.auditLog.findMany({ where: { action: "password.reset", createdAt: { gte: new Date(Date.now() - 7 * 86400000) } } }),
    db.booking.findMany({
      where: { status: { in: ["COMPLETED", "ENDED_EARLY"] }, wedajFee: { gt: 0 }, feePaidAt: null },
      select: { companionId: true, wedajFee: true, status: true, feePaidAt: true, endedAt: true, startAt: true, hours: true, companion: { select: { name: true, phone: true, email: true } } },
    }),
    db.booking.aggregate({ where: { feePaidAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } }, _sum: { wedajFee: true } }),
  ]);
  const feeRows = [...new Set(unpaidFees.map((b) => b.companionId))].map((id) => {
    const rows = unpaidFees.filter((b) => b.companionId === id);
    return { id, who: rows[0].companion, ...feeSummary(rows) };
  }).sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.owed - a.owed);
  // Requests not yet answered with a reset made after them.
  const openHelp = helpLogs.filter((h) => !resetLogs.some((r) => r.target === h.target && r.createdAt > h.createdAt));
  const helpUsers = openHelp.length ? await db.user.findMany({ where: { id: { in: [...new Set(openHelp.map((h) => h.target))] } } }) : [];
  const tempRaw = (await cookies()).get("wedaj_temp_pw")?.value;
  let temp: { name: string; contact: string; temp: string } | null = null;
  try { temp = tempRaw ? JSON.parse(tempRaw) : null; } catch { temp = null; }
  const deleteRequests = await db.auditLog.findMany({ where: { action: "account.delete_request" }, orderBy: { createdAt: "desc" }, take: 30 });
  const deleteUsers = deleteRequests.length ? await db.user.findMany({ where: { id: { in: deleteRequests.map((d) => d.target) } }, select: { id: true, name: true, phone: true, email: true } }) : [];
  const conciergeOpen = await db.conciergeRequest.findMany({ where: { handledAt: null }, orderBy: { createdAt: "asc" }, take: 50 });
  const flaggedDirect = await db.directMessage.findMany({ where: { flagged: true }, orderBy: { createdAt: "desc" }, take: 20, include: { sender: true } });
  // SOS first, then missed safety check-ins; newest first within each.
  // SOS first, then the quiet "I need to leave", then missed check-ins.
  const RANK: Record<string, number> = { SOS: 0, LEAVE: 1, MISSED_CHECKIN: 2 };
  const alerts = [...rawAlerts].sort((a, b) => (RANK[a.type] ?? 3) - (RANK[b.type] ?? 3));
  // The safety team sees live location only for people with an open alert.
  const livePoints = rawAlerts.length
    ? await db.meetingLocation.findMany({ where: { OR: rawAlerts.map((a) => ({ bookingId: a.bookingId, userId: a.userId })) } })
    : [];
  const liveFor = (bookingId: string, userId: string) => livePoints.find((p) => p.bookingId === bookingId && p.userId === userId);
  const queue = [
    { label: "SOS", n: alerts.filter((a) => a.type === "SOS").length, href: "#alerts", urgent: true },
    { label: "Asked to leave", n: alerts.filter((a) => a.type === "LEAVE").length, href: "#alerts", urgent: true },
    { label: "Missed check-ins", n: alerts.filter((a) => a.type === "MISSED_CHECKIN").length, href: "#alerts", urgent: true },
    { label: "Open reports", n: reports.length, href: "#reports", urgent: false },
    { label: "IDs to check", n: verifications.length, href: "/admin/people?status=PENDING", urgent: false },
    { label: "Password help", n: helpUsers.length, href: "#password-help", urgent: false },
    { label: "Fees owed", n: feeRows.length, href: "#fees", urgent: false },
    { label: "Concierge requests", n: conciergeOpen.length, href: "#concierge", urgent: false },
    { label: "Photos to check", n: photos.length, href: "#photos", urgent: false },
    { label: "Extra photos to check", n: gallery.length, href: "#gallery", urgent: false },
    { label: "New places", n: venues.filter((v) => !v.checked && v.safeVenue).length, href: "#venues", urgent: false },
    { label: "Flagged messages", n: flaggedDirect.length + flagged.filter((m) => m.flagged).length, href: "#flagged", urgent: false },
    { label: "Late / not paid / unsafe answers", n: badAnswers.length, href: "#answers", urgent: false },
  ];
  // Invites: who brought people in, and blocks (people who chose not to see each other).
  const [inviters, invitedTotal, blocks30] = await Promise.all([
    db.user.groupBy({ by: ["invitedById"], where: { invitedById: { not: null } }, _count: { _all: true }, orderBy: { _count: { invitedById: "desc" } }, take: 10 }),
    db.user.count({ where: { invitedById: { not: null } } }),
    db.block.count({ where: { createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } } }),
  ]);
  const inviterNames = new Map((await db.user.findMany({ where: { id: { in: inviters.map((i) => i.invitedById!) } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  const pendingPhoto = (u: { id: string; pendingPhoto: string | null }) => `/api/photos/${u.id}?pending=1&v=${u.pendingPhoto?.slice(0, 8)}`;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Safety team dashboard</h1>

      {!telegram ? (
        <Link href="/admin/telegram" className="card flex items-center justify-between gap-3 border-danger bg-red-50" data-testid="telegram-setup-nudge">
          <span><strong>Set up instant safety alerts.</strong> Right now nobody is told when someone presses SOS. Connect Telegram (2 minutes).</span>
          <span aria-hidden="true">›</span>
        </Link>
      ) : (
        <p className="text-sm"><Link href="/admin/telegram" className="text-brand underline">Telegram alerts: @{telegram.username} ✓</Link>{me.telegramChatId ? "" : " (connect your own Telegram to get them)"}</p>
      )}

      <div className="flex flex-wrap gap-2">
        <Link href="/admin/people" className="btn btn-primary !min-h-0 !py-2" data-testid="people-link">People: see and approve sign-ups</Link>
        <Link href="/admin/analytics" className="btn btn-secondary !min-h-0 !py-2" data-testid="product-analytics-link">User analytics</Link>
        <Link href="#overview" className="btn btn-ghost !min-h-0 !py-2">How Wedaj is doing</Link>
      </div>

      <nav aria-label="Queue" className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="admin-queue">
        {queue.map((q) => (
          <a key={q.label} href={q.href} className={`card !p-3 ${q.urgent && q.n > 0 ? "border-danger bg-red-50" : ""}`}>
            <strong className="block text-xl">{q.n}</strong>
            <span className="text-sm">{q.label}</span>
          </a>
        ))}
      </nav>

      <section data-testid="admin-alerts" id="alerts">
        <h2 className="mb-2 text-xl font-bold text-danger">Open safety alerts ({alerts.length})</h2>
        {alerts.length === 0 ? <p className="muted">No open alerts.</p> : (
          <ul className="space-y-3">
            {alerts.map((a) => (
              <li key={a.id} className="card border-danger/50" data-testid="alert-row">
                <p className="font-bold" data-testid="alert-type">{a.type === "SOS" ? "🆘 SOS" : a.type === "LEAVE" ? "🚪 Needs to leave (call them with a reason to go; don't mention Wedaj)" : "⚠️ Missed safety check-in"} from {a.byGuest && a.booking.guestName ? <span data-testid="alert-guest">{a.booking.guestName} (guest; booked by {a.user.name})</span> : a.user.name}</p>
                <p className="text-sm">{formatAddis(a.createdAt)} · {a.booking.venue.name}{(() => { const ph = a.byGuest && a.booking.guestPhone ? a.booking.guestPhone : a.user.phone; return ph ? <> · <a className="font-semibold underline" href={`tel:${ph}`}>{ph}</a></> : null; })()}</p>
                {(() => {
                  const p = liveFor(a.bookingId, a.userId);
                  return p ? (
                    <p className="text-sm" data-testid="alert-live">📡 Live location {Math.max(0, Math.round((Date.now() - p.at.getTime()) / 60000))} min ago: <a className="underline" href={googleMapsLink({ lat: p.lat, lng: p.lng })} target="_blank" rel="noreferrer">open map</a></p>
                  ) : null;
                })()}
                {a.lat != null && a.lng != null && (
                  <p className="text-sm">Location: <a className="underline" href={`https://www.openstreetmap.org/?mlat=${a.lat}&mlon=${a.lng}#map=17/${a.lat}/${a.lng}`} target="_blank" rel="noreferrer">{a.lat.toFixed(5)}, {a.lng.toFixed(5)}</a></p>
                )}
                <div className="mt-2 flex gap-2">
                  <Link href={`/bookings/${a.bookingId}`} className="btn btn-secondary !min-h-0 !py-2">Open booking</Link>
                  <form action={resolveAlertAction}><input type="hidden" name="alertId" value={a.id} /><button className="btn btn-primary !min-h-0 !py-2">Mark resolved</button></form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AdminOverview o={overview} />

      <section data-testid="admin-verifications">
        <h2 className="mb-2 text-xl font-bold">ID checks waiting ({verifications.length})</h2>
        {verifications.length === 0 ? <p className="muted">Nothing waiting.</p> : (
          <ul className="space-y-3">
            {verifications.map((v) => (
              <li key={v.id} className="card" data-testid="verification-row">
                <p className="font-bold">{v.user.name} · {v.user.role.toLowerCase()} · {v.idType}</p>
                <p className="text-sm muted">Submitted {formatAddis(v.createdAt)}. Images are deleted when you decide. Opening them is logged.</p>
{/* The live-selfie code: the selfie must show it written on paper. */}
                <p className="rounded-xl bg-accent-soft p-3 text-sm" data-testid="live-code-check">
                  {v.liveCode
                    ? <>The selfie must show the code <strong className="text-lg tabular-nums tracking-wider">{v.liveCode}</strong> written on paper, next to their face. No code or a different code: <strong>Disapprove</strong>.</>
                    : <>Sent before selfie codes were used: if you are not sure the selfie is new, ask for a short video call.</>}
                </p>
                <div className="my-3 grid grid-cols-3 gap-2" data-testid="id-compare">
                  {[
                    { label: "Selfie", src: v.selfie ? `/api/admin/verification-image/${v.selfie}` : null },
                    { label: "Profile photo", src: v.user.pendingPhoto ? pendingPhoto(v.user) : v.user.photo ? `/api/photos/${v.user.id}?v=${v.user.photo.slice(0, 8)}` : null },
                    { label: "ID", src: v.idImage ? `/api/admin/verification-image/${v.idImage}` : null },
                  ].map((i) => (
                    <a key={i.label} href={i.src ?? undefined} target="_blank" rel="noreferrer" className="block text-center text-xs">
                      {i.src ? (
                        // eslint-disable-next-line @next/next/no-img-element -- private, access-checked image
                        <img src={i.src} alt={`${i.label} of ${v.user.name}`} className="aspect-square w-full rounded-xl bg-soft object-cover" />
                      ) : <span className="flex aspect-square w-full items-center justify-center rounded-xl bg-soft muted">None</span>}
                      <span className="mt-1 block font-semibold">{i.label}</span>
                    </a>
                  ))}
                </div>
                <p className="mb-1 text-sm" data-testid="id-dob">
                  Date of birth given: <strong>{v.user.birthDate ? `${v.user.birthDate.toISOString().slice(0, 10)} (age ${ageOn(v.user.birthDate)})` : "not given"}</strong>. Check it matches the ID. Reject anyone under 18.
                </p>
                <p className="mb-2 text-sm">Approve only if all three show the same person and the selfie shows the code. Approving also approves their profile photo.</p>
                <form action={reviewVerificationAction} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="verificationId" value={v.id} />
                  <input name="note" placeholder="Note (optional)" className="flex-1" />
                  <button name="decision" value="approve" className="btn btn-primary !min-h-0 !py-2">Approve</button>
                  <button name="decision" value="reject" className="btn btn-danger !min-h-0 !py-2">Reject</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-testid="admin-photos" id="photos">
        <h2 className="mb-2 text-xl font-bold">Profile photos to check ({photos.length})</h2>
        <p className="muted mb-2">Approve only a clear photo of the same person as their ID selfie or current photo. No sunglasses, groups, children or suggestive photos.</p>
        {photos.length === 0 ? <p className="muted">Nothing waiting.</p> : (
          <ul className="space-y-3">
            {photos.map((u) => (
              <li key={u.id} className="card flex flex-wrap items-center gap-3" data-testid="photo-row">
                {/* eslint-disable-next-line @next/next/no-img-element -- private, access-checked image */}
                <img src={pendingPhoto(u)} alt={`New photo of ${u.name}`} className="h-24 w-24 rounded-xl object-cover" />
                {u.photo && (
                  // eslint-disable-next-line @next/next/no-img-element -- private, access-checked image
                  <img src={`/api/photos/${u.id}?v=${u.photo.slice(0, 8)}`} alt={`Current photo of ${u.name}`} className="h-24 w-24 rounded-xl object-cover opacity-80" />
                )}
                <div className="flex-1">
                  <p className="font-bold">{u.name} · {u.role.toLowerCase()} · ID {u.verificationStatus.toLowerCase()}</p>
                  <p className="text-sm muted">{u.photo ? "Replacing their current photo (right)." : "First photo."}</p>
                </div>
                <form action={reviewPhotoAction} className="flex gap-2">
                  <input type="hidden" name="userId" value={u.id} />
                  <button name="decision" value="approve" className="btn btn-primary !min-h-0 !py-2">Approve photo</button>
                  <button name="decision" value="reject" className="btn btn-danger !min-h-0 !py-2">Reject</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-testid="admin-fees" id="fees">
        <h2 className="mb-1 text-xl font-bold">Wedaj fees owed ({feeRows.length})</h2>
        <p className="muted mb-2">
          Companions send 10% of each completed meeting by Telebirr to {wedajTelebirr()}, with their phone number as the reason. When it arrives, press Mark paid.
          Collected this month: <strong>{formatEtb(paidThisMonth._sum.wedajFee ?? 0)}</strong>.
        </p>
        {feeRows.length === 0 ? <p className="muted">Nothing owed.</p> : (
          <ul className="space-y-2">
            {feeRows.map((f) => (
              <li key={f.id} className={`card flex flex-wrap items-center justify-between gap-2 ${f.overdue ? "border-2 border-danger" : ""}`} data-testid="fee-row">
                <span>
                  <strong>{f.who.name}</strong> · {f.who.phone ? <a className="underline" href={`tel:${f.who.phone}`}>{f.who.phone}</a> : f.who.email}<br />
                  <span className="text-sm">{formatEtb(f.owed)} for {f.count} meeting(s) · oldest {f.oldest ? formatAddis(f.oldest) : ""}{f.overdue ? " · paused for late payment" : ""}</span>
                </span>
                <form action={markFeesPaidAction}>
                  <input type="hidden" name="companionId" value={f.id} />
                  <button className="btn btn-primary !min-h-0 !py-2">Mark paid</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-testid="admin-concierge" id="concierge">
        <h2 className="mb-2 text-xl font-bold">&quot;Tell us what you need&quot; requests ({conciergeOpen.length})</h2>
        <p className="muted mb-2">Match these by hand: find a local friend, then call or message the person.</p>
        {conciergeOpen.length === 0 ? <p className="muted">Nothing waiting.</p> : (
          <ul className="space-y-2">
            {conciergeOpen.map((c) => (
              <li key={c.id} className="card flex flex-wrap items-center justify-between gap-2 text-sm" data-testid="concierge-row">
                <span><strong>{c.name}</strong> · {c.contact} · {c.activity} · {c.area} · {c.whenText}{c.note ? ` · “${c.note}”` : ""} <span className="muted">({formatAddis(c.createdAt)})</span></span>
                <form action={markConciergeHandledAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <button className="btn btn-ghost !min-h-0 !py-2">Handled</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-testid="admin-deletions" id="deletions">
        <h2 className="mb-2 text-xl font-bold">Account deletion requests ({deleteRequests.length})</h2>
        <p className="muted mb-2">Delete or anonymise the account and its photos, then tell the person. Answer within 30 days.</p>
        {deleteRequests.length === 0 ? <p className="muted">None.</p> : (
          <ul className="space-y-1 text-sm">
            {deleteRequests.map((d) => { const u = deleteUsers.find((x) => x.id === d.target); return <li key={d.id}>{u ? `${u.name} · ${u.phone ?? u.email}` : d.target} · {formatAddis(d.createdAt)}</li>; })}
          </ul>
        )}
      </section>

      <section data-testid="password-help" id="password-help">
        <h2 className="mb-2 text-xl font-bold">Password help ({helpUsers.length})</h2>
        <div className="card mb-3">Locked out of your admin login? You can issue yourself a temporary password while signed in. It appears here for 2 minutes; use it to update your password in Profile. Other admin accounts remain protected.
          <form action={resetPasswordAction} className="mt-3">
            <input type="hidden" name="userId" value={me.id} />
            <button className="btn btn-secondary !min-h-0 !py-2">Reset my admin password</button>
          </form>
        </div>
        {temp && (
          <p className="mb-3 rounded-xl border-2 border-brand bg-brand-soft p-3" data-testid="temp-password">
            Temporary password for <strong>{temp.name}</strong> ({temp.contact}): <strong className="font-mono text-lg">{temp.temp}</strong><br />
            <span className="text-sm">{temp.contact === (me.phone ?? me.email) ? "Use this to update your password in Profile. It disappears from here in 2 minutes." : "Read it out on the phone, then ask them to change it on their Profile page. It disappears from here in 2 minutes."}</span>
          </p>
        )}
        <p className="muted mb-2">Call the number. Ask them their name and something only they know (who they booked, their area). Only then set a temporary password.</p>
        {helpUsers.length === 0 ? <p className="muted">Nobody waiting.</p> : (
          <ul className="space-y-2">
            {helpUsers.map((u) => (
              <li key={u.id} className="card flex flex-wrap items-center justify-between gap-2" data-testid="help-row">
                <span><strong>{u.name}</strong> · {u.phone ? <a className="underline" href={`tel:${u.phone}`}>{u.phone}</a> : u.email} · {u.role.toLowerCase()}</span>
                <form action={resetPasswordAction}>
                  <input type="hidden" name="userId" value={u.id} />
                  <button className="btn btn-primary !min-h-0 !py-2">Set temporary password</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-testid="admin-gallery" id="gallery">
        <h2 className="mb-2 text-xl font-bold">Extra photos to check ({gallery.length})</h2>
        <p className="muted mb-2">New photos and photos members reported. Approve the local friend&apos;s everyday photos (cafés, walks, places in Addis). Remove anything suggestive, photos of someone else or of children, or photos showing a phone number or social handle.</p>
        {gallery.length === 0 ? <p className="muted">Nothing waiting.</p> : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {gallery.map((g) => (
              <li key={g.id} className="card flex items-center gap-3" data-testid="gallery-row">
                {/* eslint-disable-next-line @next/next/no-img-element -- private, access-checked image */}
                <img src={`/api/gallery/${g.id}`} alt={`Extra photo from ${g.user.name}`} className="h-24 w-24 rounded-xl object-cover" />
                <div className="flex-1 space-y-2">
                  <p className="font-bold">{g.user.name} <span className="text-xs font-normal text-muted">{g.reportedAt ? "reported" : "new"}</span></p>
                  <form action={reviewGalleryPhotoAction} className="flex flex-wrap gap-2">
                    <input type="hidden" name="photoId" value={g.id} />
                    <button name="decision" value="keep" className="btn btn-primary !min-h-0 !py-2">{g.status === "PENDING" ? "Approve" : "Keep"}</button>
                    <button name="decision" value="remove" className="btn btn-danger !min-h-0 !py-2">Remove</button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-testid="admin-reports" id="reports">
        <h2 className="mb-2 text-xl font-bold">Reports ({reports.length})</h2>
        {reports.length === 0 ? <p className="muted">No open reports.</p> : (
          <ul className="space-y-3">
            {reports.map((r) => {
              const minutes = Math.round((Date.now() - r.createdAt.getTime()) / 60000);
              const late = r.status === "OPEN" && minutes > REPORT_REPLY_MINUTES;
              return (
                <li key={r.id} className="card">
                  <p className="font-bold">{r.category.replace("_", " ")} · from {r.reporter.name} · {r.status.toLowerCase()}</p>
                  <p>{r.description}</p>
                  <p className={`text-sm ${late ? "font-bold text-danger" : "muted"}`}>{minutes} min ago{late ? ` (past the ${REPORT_REPLY_MINUTES}-minute reply promise)` : ""}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Link href={`/bookings/${r.bookingId}`} className="btn btn-secondary !min-h-0 !py-2">Open booking</Link>
                    <form action={reportStatusAction} className="flex gap-2">
                      <input type="hidden" name="reportId" value={r.id} />
                      <button name="status" value="ANSWERED" className="btn btn-ghost !min-h-0 !py-2">I replied</button>
                      <button name="status" value="RESOLVED" className="btn btn-primary !min-h-0 !py-2">Resolved</button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section data-testid="admin-payments">
        <h2 className="mb-2 text-xl font-bold">CBE transfers and companion withdrawals ({payments.length})</h2>
        {payments.length === 0 ? <p className="muted">None.</p> : (
          <ul className="space-y-3">
            {payments.map((p) => (
              <li key={p.id} className="card flex flex-wrap items-center justify-between gap-2" data-testid="payment-row">
                <div>
                  <p className="font-bold">{p.amount.toLocaleString("en-US")} ETB · {p.booking.customer.name} → {p.booking.companion.name}</p>
                  {p.provider === "CBE" && <p className="text-sm">Customer reference: {p.providerRef ?? "not provided"}</p>}
                  {p.payoutRequestedAt && <p className="text-sm">Withdrawal requested {formatAddis(p.payoutRequestedAt)} · payout {p.payout.toLocaleString("en-US")} ETB</p>}
                  {p.provider === "CBE" && p.payoutRequestedAt && <p className="text-sm">Pay to: {p.payoutAccountName ?? "Name missing"} · CBE {p.payoutAccountNumber ?? "Account missing"}</p>}
                  <StatusBadge status={p.status} />
                </div>
                <div className="flex flex-wrap gap-2">
                  {p.status === "PENDING" && <form action={paymentAction}><input type="hidden" name="paymentId" value={p.id} /><button name="action" value="verify" className="btn btn-primary !min-h-0 !py-2">Confirm CBE payment</button></form>}
                  {p.status === "HELD" && <form action={paymentAction}><input type="hidden" name="paymentId" value={p.id} /><button name="action" value="freeze" className="btn btn-ghost !min-h-0 !py-2">Freeze</button></form>}
                  {["HELD", "FROZEN"].includes(p.status) && p.payoutRequestedAt && <form action={paymentAction} className="flex flex-wrap gap-2"><input type="hidden" name="paymentId" value={p.id} /><input name="transferRef" required minLength={4} maxLength={100} placeholder="CBE payout reference" className="min-w-48" /><button name="action" value="release" className="btn btn-primary !min-h-0 !py-2">Mark payout sent</button></form>}
                  {p.status !== "PENDING" && <form action={paymentAction} className="flex flex-wrap gap-2"><input type="hidden" name="paymentId" value={p.id} />{p.provider === "CBE" && <input name="transferRef" required minLength={4} maxLength={100} placeholder="CBE refund reference" className="min-w-48" />}<button name="action" value="refund" className="btn btn-danger !min-h-0 !py-2">{p.provider === "CBE" ? "Mark refund sent" : "Refund customer"}</button></form>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="flagged">
        <h2 className="mb-2 text-xl font-bold">Flagged and blocked chat messages</h2>
        {flagged.length === 0 ? <p className="muted">None.</p> : (
          <ul className="space-y-2">
            {flagged.map((m) => (
              <li key={m.id} className="card text-sm">
                <strong>{m.sender.name}</strong> ({m.blocked ? "blocked" : "flagged"}): {m.text}{" "}
                <Link href={`/bookings/${m.bookingId}`} className="underline">booking</Link>
              </li>
            ))}
          </ul>
        )}
        <h3 className="mb-2 mt-4 font-bold">Flagged messages before booking ({flaggedDirect.length})</h3>
        {flaggedDirect.length === 0 ? <p className="muted">None.</p> : (
          <ul className="space-y-2" data-testid="flagged-direct">
            {flaggedDirect.map((m) => (
              <li key={m.id} className="card text-sm">
                <strong>{m.sender.name}</strong> ({formatAddis(m.createdAt)}): {m.text}{" "}
                <Link href={`/messages/${m.conversationId}`} className="underline">conversation</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-testid="admin-answers" id="answers">
        <h2 className="mb-2 text-xl font-bold">After-meeting answers that need a look ({badAnswers.length})</h2>
        {badAnswers.length === 0 ? <p className="muted">None in the last 30 days.</p> : (
          <ul className="space-y-2">
            {badAnswers.map((r) => (
              <li key={r.id} className="card text-sm">
                <strong>{r.author.name}</strong> about <strong>{r.target.name}</strong>:{" "}
                {[r.onTime === false && "not on time", r.paidAsAgreed === false && "price not as agreed", r.feltSafe === false && "did not feel safe"].filter(Boolean).join(", ")}{" "}
                <Link href={`/bookings/${r.bookingId}`} className="underline">booking</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-testid="admin-venues" id="venues">
        <h2 className="mb-2 text-xl font-bold">Meeting places ({venues.filter((v) => v.safeVenue).length} listed, {venues.filter((v) => !v.checked && v.safeVenue).length} new to check)</h2>
        {venues.filter((v) => v.safeVenue).length === 0 && (
          <p className="mb-2 rounded-xl bg-accent-soft p-3 font-semibold" data-testid="no-listed-venues">
            No meeting place is listed yet. Members can add public places on the map from any booking form, or add a partner venue below and tick &quot;Owner agreed and staff briefed&quot;.
          </p>
        )}
        <p className="muted mb-2">Only list a venue after the owner agreed and the staff were briefed. Print the check-in link as a QR code for the venue.</p>
        <form action={createVenueAction} className="card mb-3 grid gap-2 sm:grid-cols-2" data-testid="venue-form">
          <input name="name" placeholder="Venue name" required aria-label="Venue name" />
          <input name="area" placeholder="Area (e.g. Bole)" required aria-label="Area" />
          <input name="address" placeholder="Address" required className="sm:col-span-2" aria-label="Address" />
          <select name="kind" aria-label="Kind">
            <option value="CAFE">Cafe</option><option value="MALL">Mall</option><option value="GYM">Gym</option><option value="MUSEUM">Museum</option><option value="PARK">Park</option>
          </select>
          <label className="flex items-center gap-2"><input type="checkbox" name="confirmed" /> Owner agreed and staff briefed (list it now)</label>
          <div className="sm:col-span-2">
            <p className="label">Location (optional, lets people check in with their phone&apos;s location too)</p>
            <MapPicker
              places={venues.filter((v) => v.lat != null && v.lng != null).map((v) => ({ id: v.id, name: v.name, lat: v.lat!, lng: v.lng!, partner: v.partner }))}
              labels={{ search: "Search for a place", searchButton: "Search", noResults: "Nothing found. Tap the map instead.", tapHint: "Tap the map to mark the venue.", picked: "Location marked", googleLink: "Or paste its Google Maps link", useLink: "Use link", badLink: "That doesn't look like a Google Maps link with a location.", myLocation: "Use my current location" }}
            />
          </div>
          <button className="btn btn-primary sm:col-span-2" data-testid="venue-submit">Add venue</button>
        </form>
        <ul className="space-y-2">
          {venues.map((v) => (
            <li key={v.id} className="card flex flex-wrap items-center justify-between gap-2" data-testid="venue-row">
              <span>
                <strong>{v.name}</strong> · {v.area} · {v.partner ? <>partner · code <code>{v.checkinCode}</code> · <Link href={`/checkin/${v.checkinCode}`} className="underline">check-in link</Link></> : <>public place added by a member</>}
                {v.lat != null && v.lng != null && <> · <a href={googleMapsLink({ lat: v.lat, lng: v.lng })} target="_blank" rel="noreferrer" className="underline">map</a></>}
                {!v.safeVenue && <span className="ml-2 font-bold text-danger">NOT LISTED</span>}
                {!v.checked && v.safeVenue && <span className="ml-2 font-bold text-accent-dark" data-testid="unchecked-place">NEW: daytime only until checked</span>}
              </span>
              <div className="flex gap-2">
                {!v.checked && (
                  <form action={checkPlaceAction}>
                    <input type="hidden" name="venueId" value={v.id} />
                    <button className="btn btn-primary !min-h-0 !py-2">Checked: busy public place</button>
                  </form>
                )}
                <form action={toggleVenueAction}>
                  <input type="hidden" name="venueId" value={v.id} />
                  <button className="btn btn-ghost !min-h-0 !py-2">{v.safeVenue ? "Unlist" : "List"}</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">People (newest 30)</h2>
          <Link href="/admin/people" className="btn btn-secondary !min-h-0 !py-2" data-testid="all-people">See everyone, approve or reject</Link>
        </div>
        <ul className="space-y-2">
          {users.map((u) => (
            <li key={u.id} className="card flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>{u.name}</strong> · {u.role.toLowerCase()} · {u.verificationStatus.toLowerCase()} · strikes {u.strikes}
                {u.banned && <span className="ml-2 font-bold text-danger">BANNED</span>}
              </span>
              <form action={userAction} className="flex gap-2">
                <input type="hidden" name="userId" value={u.id} />
                <button name="action" value="strike" className="btn btn-ghost !min-h-0 !py-2">Add strike</button>
                {u.banned
                  ? <button name="action" value="unban" className="btn btn-secondary !min-h-0 !py-2">Unban</button>
                  : <button name="action" value="ban" className="btn btn-danger !min-h-0 !py-2">Ban</button>}
              </form>
            </li>
          ))}
        </ul>
      </section>
      <section id="invites" className="space-y-2" data-testid="admin-invites">
        <h2 className="text-xl font-bold">Invites and blocks</h2>
        <p className="text-sm">Joined with an invite link: <strong data-testid="invited-total">{invitedTotal}</strong> · Blocks in the last 30 days: <strong>{blocks30}</strong></p>
        {inviters.length > 0 && (
          <ol className="card list-decimal space-y-1 pl-8 text-sm">
            {inviters.map((i) => (
              <li key={i.invitedById}><Link className="underline" href={`/admin/people/${i.invitedById}`}>{inviterNames.get(i.invitedById!) ?? "Deleted account"}</Link>: {i._count._all} joined</li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
