import Link from "next/link";
import { createVenueAction, toggleVenueAction, paymentAction, reportStatusAction, resolveAlertAction, reviewVerificationAction, userAction } from "@/app/actions/admin";
import { Notice } from "@/components/Notice";
import { StatusBadge } from "@/components/StatusBadge";
import { requireAdmin } from "@/lib/auth";
import { sweepMissedCheckins } from "@/lib/bookings";
import { REPORT_REPLY_MINUTES } from "@/lib/constants";
import { db } from "@/lib/db";
import { formatAddis } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireAdmin();
  const { error } = await searchParams;
  await sweepMissedCheckins();

  const [alerts, verifications, reports, payments, users, flagged, venues] = await Promise.all([
    db.safetyAlert.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "desc" }, include: { user: true, booking: { include: { venue: true } } } }),
    db.verification.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, include: { user: true } }),
    db.report.findMany({ where: { status: { not: "RESOLVED" } }, orderBy: { createdAt: "asc" }, include: { reporter: true, booking: { include: { payment: true } } } }),
    db.payment.findMany({ where: { status: { in: ["HELD", "FROZEN"] } }, orderBy: { updatedAt: "desc" }, include: { booking: { include: { customer: true, companion: true } } } }),
    db.user.findMany({ where: { role: { not: "ADMIN" } }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.message.findMany({ where: { OR: [{ flagged: true }, { blocked: true }] }, orderBy: { createdAt: "desc" }, take: 15, include: { sender: true } }),
    db.venue.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Safety team dashboard</h1>
      <Notice error={error} />

      <section data-testid="admin-alerts">
        <h2 className="mb-2 text-xl font-bold text-danger">Open safety alerts ({alerts.length})</h2>
        {alerts.length === 0 ? <p className="muted">No open alerts.</p> : (
          <ul className="space-y-3">
            {alerts.map((a) => (
              <li key={a.id} className="card border-danger/50" data-testid="alert-row">
                <p className="font-bold">{a.type === "SOS" ? "🆘 SOS" : "⚠️ Missed safety check-in"} from {a.user.name}</p>
                <p className="text-sm">{formatAddis(a.createdAt)} · {a.booking.venue.name}</p>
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

      <section data-testid="admin-verifications">
        <h2 className="mb-2 text-xl font-bold">ID checks waiting ({verifications.length})</h2>
        {verifications.length === 0 ? <p className="muted">Nothing waiting.</p> : (
          <ul className="space-y-3">
            {verifications.map((v) => (
              <li key={v.id} className="card" data-testid="verification-row">
                <p className="font-bold">{v.user.name} · {v.user.role.toLowerCase()} · {v.idType}</p>
                <p className="text-sm muted">Submitted {formatAddis(v.createdAt)}. Images are deleted when you decide. Opening them is logged.</p>
                <div className="my-2 flex gap-3">
                  {v.idImage && <a className="underline" href={`/api/admin/verification-image/${v.idImage}`} target="_blank" rel="noreferrer">ID photo</a>}
                  {v.selfie && <a className="underline" href={`/api/admin/verification-image/${v.selfie}`} target="_blank" rel="noreferrer">Selfie</a>}
                </div>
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

      <section data-testid="admin-reports">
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
        <h2 className="mb-2 text-xl font-bold">Payments held or frozen ({payments.length})</h2>
        {payments.length === 0 ? <p className="muted">None.</p> : (
          <ul className="space-y-3">
            {payments.map((p) => (
              <li key={p.id} className="card flex flex-wrap items-center justify-between gap-2" data-testid="payment-row">
                <div>
                  <p className="font-bold">{p.amount.toLocaleString("en-US")} ETB · {p.booking.customer.name} → {p.booking.companion.name}</p>
                  <StatusBadge status={p.status} />
                </div>
                <form action={paymentAction} className="flex gap-2">
                  <input type="hidden" name="paymentId" value={p.id} />
                  {p.status === "HELD" && <button name="action" value="freeze" className="btn btn-ghost !min-h-0 !py-2">Freeze</button>}
                  <button name="action" value="release" className="btn btn-primary !min-h-0 !py-2">Release to companion</button>
                  <button name="action" value="refund" className="btn btn-danger !min-h-0 !py-2">Refund customer</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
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
      </section>

      <section data-testid="admin-venues">
        <h2 className="mb-2 text-xl font-bold">Safe Venues ({venues.filter((v) => v.safeVenue).length} listed)</h2>
        {venues.filter((v) => v.safeVenue).length === 0 && (
          <p className="mb-2 rounded-xl bg-amber-50 p-3 font-semibold" data-testid="no-listed-venues">
            No Safe Venue is listed yet, so nobody can book. Add your first one below and tick &quot;Owner agreed and staff briefed&quot;.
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
          <button className="btn btn-primary sm:col-span-2" data-testid="venue-submit">Add venue</button>
        </form>
        <ul className="space-y-2">
          {venues.map((v) => (
            <li key={v.id} className="card flex flex-wrap items-center justify-between gap-2" data-testid="venue-row">
              <span>
                <strong>{v.name}</strong> · {v.area} · code <code>{v.checkinCode}</code> · <Link href={`/checkin/${v.checkinCode}`} className="underline">check-in link</Link>
                {!v.safeVenue && <span className="ml-2 font-bold text-danger">NOT LISTED</span>}
              </span>
              <form action={toggleVenueAction}>
                <input type="hidden" name="venueId" value={v.id} />
                <button className="btn btn-ghost !min-h-0 !py-2">{v.safeVenue ? "Unlist" : "List"}</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 text-xl font-bold">People</h2>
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
    </div>
  );
}
