import Link from "next/link";
import { toggleAvailability } from "@/app/actions/profile";
import { Notice } from "@/components/Notice";
import { StatusBadge } from "@/components/StatusBadge";
import { getT } from "@/i18n";
import { requireUser } from "@/lib/auth";
import { CATEGORIES, isCategory } from "@/lib/constants";
import { db } from "@/lib/db";
import { formatAddis } from "@/lib/time";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const user = await requireUser("/dashboard");
  const { notice } = await searchParams;
  const { t } = await getT();
  const bookings = await db.booking.findMany({
    where: { OR: [{ customerId: user.id }, { companionId: user.id }] },
    include: { customer: true, companion: true, venue: true },
    orderBy: { startAt: "desc" },
  });
  const done = new Set(["COMPLETED", "ENDED_EARLY", "CANCELLED", "DECLINED"]);
  const active = bookings.filter((b) => !done.has(b.status)).sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const past = bookings.filter((b) => done.has(b.status));

  const row = (b: (typeof bookings)[number]) => {
    const other = b.customerId === user.id ? b.companion : b.customer;
    return (
      <li key={b.id}>
        <Link href={`/bookings/${b.id}`} className="card flex flex-wrap items-center justify-between gap-2 hover:border-brand" data-testid="booking-row">
          <div>
            <p className="font-bold">{other.name} · {isCategory(b.category) ? CATEGORIES[b.category].label : b.category}</p>
            <p className="text-sm muted">{formatAddis(b.startAt)} · {b.hours} h · {b.venue.name}</p>
          </div>
          <StatusBadge status={b.status} />
        </Link>
      </li>
    );
  };

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">{t("dash.title")}</h1>
      <Notice notice={notice} />
      {user.verificationStatus !== "APPROVED" && (
        <p className="mb-4 rounded-xl bg-amber-50 p-3">
          {user.verificationStatus === "PENDING" ? "Your ID is being reviewed." : "Verify your ID to book or accept bookings."}{" "}
          <Link href="/verify" className="underline">ID check</Link>
        </p>
      )}
      <Link href="/photo" className="card mb-4 flex items-center justify-between gap-3 hover:border-brand" data-testid="photo-card">
        <span>
          {user.photo
            ? user.pendingPhoto ? "Your new photo is waiting for review." : "Your profile photo is approved."
            : user.pendingPhoto ? "Your photo is waiting for the safety team." : user.photoStatus === "REJECTED" ? "Your photo wasn't approved. Please upload a clear photo of your face." : "Add a profile photo so people know who they're meeting."}
        </span>
        <span className="btn btn-secondary !min-h-0 !py-2">Your photo</span>
      </Link>
      {user.profile && (
        <form action={toggleAvailability} className="card mb-4 flex items-center justify-between gap-3">
          <span>{user.profile.available ? "You are visible and taking bookings." : "You are hidden and not taking bookings."}</span>
          <button className="btn btn-secondary">{user.profile.available ? "Pause bookings" : "Resume bookings"}</button>
        </form>
      )}
      <h2 className="mb-2 text-lg font-bold">{t("dash.active")}</h2>
      {active.length === 0 ? <p className="mb-6 muted">{t("dash.none")}</p> : <ul className="mb-6 space-y-3">{active.map(row)}</ul>}
      {past.length > 0 && (<><h2 className="mb-2 text-lg font-bold">{t("dash.past")}</h2><ul className="space-y-3">{past.map(row)}</ul></>)}
    </div>
  );
}
