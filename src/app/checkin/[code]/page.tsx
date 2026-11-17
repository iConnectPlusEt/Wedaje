import Link from "next/link";
import { checkInAction } from "@/app/actions/booking";
import { Notice } from "@/components/Notice";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { addHours } from "@/lib/time";

// Landing page for the QR code on each Safe Venue's table card.
export default async function CheckinPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ error?: string }> }) {
  const { code } = await params;
  const { error } = await searchParams;
  const user = await requireUser(`/checkin/${code}`);
  const { t } = await getT();
  const venue = await db.venue.findUnique({ where: { checkinCode: code.toUpperCase() } });
  if (!venue) return <p>That venue code is not recognised.</p>;

  const now = new Date();
  const candidates = await db.booking.findMany({
    where: { venueId: venue.id, status: { in: ["PAID", "IN_PROGRESS"] }, OR: [{ customerId: user.id }, { companionId: user.id }] },
    orderBy: { startAt: "asc" },
  });
  const booking = candidates.find((b) => now >= addHours(b.startAt, -0.5) && now <= addHours(b.startAt, b.hours));

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{venue.name}</h1>
      <Notice error={error} />
      {booking ? (
        <form action={checkInAction} className="card">
          <input type="hidden" name="bookingId" value={booking.id} />
          <input type="hidden" name="code" value={venue.checkinCode} />
          <p className="mb-3">You&apos;re at the right place. Check in to your booking.</p>
          <button className="btn btn-primary w-full">{t("booking.checkin")}</button>
        </form>
      ) : (
        <p className="card">You have no booking at this venue right now. Check-in opens 30 minutes before your start time.</p>
      )}
      <Link href="/dashboard" className="text-brand underline">{t("nav.dashboard")}</Link>
    </div>
  );
}
