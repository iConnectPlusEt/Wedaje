// A local friend's earnings: this week, this month and all time, the last 8 weeks, and every meeting with its fee.
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { autoCompleteMeetings, companionFees } from "@/lib/bookings";
import { CATEGORIES, isCategory } from "@/lib/constants";
import { db } from "@/lib/db";
import { earningsSummary, held, type Totals } from "@/lib/earnings";
import { feeRate, hoursForEarnings, wedajTelebirr } from "@/lib/fees";
import { formatEtb } from "@/lib/pricing";
import { formatAddis } from "@/lib/time";
import { paymentsMode } from "@/lib/config";

export const dynamic = "force-dynamic";
export const metadata = { title: "Earnings | Wedaj" };

const day = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Addis_Ababa", day: "numeric", month: "short" }).format(d);

function Card({ title, t, testid }: { title: string; t: Totals; testid: string }) {
  return (
    <div className="card !p-4" data-testid={testid}>
      <span className="block text-xs text-muted">{title}</span>
      <strong className="block text-2xl">{formatEtb(t.kept)}</strong>
      <span className="block text-xs text-muted">
        you keep · {t.meetings} meeting{t.meetings === 1 ? "" : "s"}, {t.hours} h · {formatEtb(t.earned)} agreed, {formatEtb(t.fees)} Wedaj fee
      </span>
    </div>
  );
}

export default async function EarningsPage() {
  const user = await requireUser("/dashboard/earnings");
  if (!user.profile) redirect("/dashboard");
  const now = new Date();
  const cbePayments = paymentsMode() === "cbe";
  await autoCompleteMeetings(now);
  const [rows, fees] = await Promise.all([
    db.booking.findMany({
      where: { companionId: user.id, status: { in: ["COMPLETED", "ENDED_EARLY"] } },
      orderBy: { startAt: "desc" },
      select: { id: true, startAt: true, hours: true, customerCheckinAt: true, companionCheckinAt: true, endedAt: true, companionFee: true, wedajFee: true, feePaidAt: true, status: true, category: true, customer: { select: { name: true } } },
    }),
    companionFees(user.id, now),
  ]);
  const s = earningsSummary(rows, now);
  const top = Math.max(1, ...s.series.map((w) => w.kept));

  return (
    <div className="mx-auto max-w-2xl space-y-5" data-testid="earnings">
      <div>
        <Link href="/dashboard" className="text-sm text-brand underline">Back to your dashboard</Link>
        <h1 className="mt-1 text-3xl font-extrabold">Your earnings</h1>
        <p className="text-sm text-muted">{cbePayments ? "Completed meetings. Customers pay Wedaj by CBE before meeting; request your payout from each completed booking." : `Meetings that happened. Customers pay you in person; Wedaj's fee is ${Math.round(feeRate() * 100)}% of your price.`}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card title="This week" t={s.week} testid="earn-week" />
        <Card title="This month" t={s.month} testid="earn-month" />
        <Card title="All time" t={s.all} testid="earn-all" />
      </div>

      <section className="card space-y-3" aria-labelledby="weeks-h">
        <h2 id="weeks-h" className="text-lg font-bold">Last 8 weeks (what you keep)</h2>
        <ol className="flex h-40 items-end gap-2" data-testid="earn-weeks">
          {s.series.map((w) => (
            <li key={w.from.toISOString()} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`Week of ${day(w.from)}: ${formatEtb(w.kept)}, ${w.meetings} meetings`}>
              <span className="text-[10px] text-muted">{w.kept ? Math.round(w.kept / 100) / 10 + "k" : ""}</span>
              <span className="w-full rounded-t-md bg-brand" style={{ height: `${Math.max(w.kept ? 4 : 1, (w.kept / top) * 100)}%`, opacity: w.kept ? 1 : 0.25 }} />
              <span className="text-[10px] text-muted">{day(w.from)}</span>
            </li>
          ))}
        </ol>
        <details className="text-sm">
          <summary className="cursor-pointer text-muted underline">See the numbers</summary>
          <table className="mt-2 w-full text-left">
            <thead><tr className="text-muted"><th className="py-1">Week of</th><th>Meetings</th><th>Agreed</th><th>You keep</th></tr></thead>
            <tbody>{s.series.map((w) => <tr key={w.from.toISOString()} className="border-t border-line"><td className="py-1">{day(w.from)}</td><td>{w.meetings}</td><td>{formatEtb(w.earned)}</td><td>{formatEtb(w.kept)}</td></tr>)}</tbody>
          </table>
        </details>
      </section>

      <section className={`card space-y-2 ${fees.overdue ? "border-2 border-danger" : ""}`} data-testid="earn-fees">
        <h2 className="text-lg font-bold">Wedaj fees</h2>
        <p className="text-sm"><strong>{formatEtb(s.feesOwed)}</strong> to pay now · {formatEtb(s.feesPaid)} paid so far</p>
        {!cbePayments && s.feesOwed > 0 && (
          <p className="rounded-xl bg-soft p-3 text-sm">
            Send it by Telebirr to <strong className="whitespace-nowrap">{wedajTelebirr()}</strong> and write <strong>{user.phone ?? user.email}</strong> as the reason.
            {fees.dueBy && <> Please pay by {day(fees.dueBy)}{fees.overdue ? " (late: you are hidden from search until it is confirmed)" : ""}.</>}
          </p>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold">Meetings</h2>
        {rows.length === 0 ? <p className="text-muted">No meetings yet. Your earnings show here after your first meeting.</p> : (
          <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-white" data-testid="earn-list">
            {rows.filter(held).slice(0, 100).map((b) => (
              <li key={b.id}>
                <Link href={`/bookings/${b.id}`} className="flex items-center justify-between gap-3 p-3 hover:bg-soft">
                  <span className="min-w-0">
                    <strong className="block truncate">{isCategory(b.category) ? CATEGORIES[b.category].label : b.category} with {b.customer.name.split(" ")[0]}</strong>
                    <span className="block text-xs text-muted">{formatAddis(b.startAt)} · {hoursForEarnings(b)} h counted{b.status === "ENDED_EARLY" ? " · ended early" : ""}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm">
                    <strong className="block">{formatEtb(b.companionFee - b.wedajFee)}</strong>
                    <span className="block text-xs text-muted">{b.wedajFee ? `fee ${formatEtb(b.wedajFee)} · ${b.feePaidAt ? "paid" : "to pay"}` : "no fee"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
