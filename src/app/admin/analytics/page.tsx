import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

type Search = Promise<{ days?: string }>;

export default async function ProductAnalyticsPage({ searchParams }: { searchParams: Search }) {
  await requireAdmin();
  const rawDays = Number((await searchParams).days);
  const days = [7, 30, 90].includes(rawDays) ? rawDays : 30;
  const since = new Date(Date.now() - days * 86_400_000);
  const where = { createdAt: { gte: since } };
  const [events, pages, clicks, forms, devices, sessions, users, avgTime] = await Promise.all([
    db.productEvent.groupBy({ by: ["event"], where, _count: { _all: true } }),
    db.productEvent.groupBy({ by: ["route"], where: { ...where, event: "page_view" }, _count: { _all: true }, orderBy: { _count: { route: "desc" } }, take: 12 }),
    db.productEvent.groupBy({ by: ["route", "target", "event"], where: { ...where, event: { in: ["click", "control_change", "rage_click", "push_on", "push_off", "install_accept"] } }, _count: { _all: true }, orderBy: { _count: { target: "desc" } } }),
    db.productEvent.groupBy({ by: ["target", "event", "sessionKey"], where: { ...where, event: { in: ["form_start", "form_submit", "form_success", "form_invalid", "form_stuck"] } }, _count: { _all: true } }),
    db.productEvent.groupBy({ by: ["device", "sessionKey"], where }),
    db.productEvent.groupBy({ by: ["sessionKey"], where: { ...where, event: "page_view" } }),
    db.productEvent.groupBy({ by: ["userKey"], where: { ...where, userKey: { not: null } } }),
    db.productEvent.aggregate({ where: { ...where, event: "page_exit", durationMs: { not: null } }, _avg: { durationMs: true } }),
  ]);
  const count = (name: string) => events.find((e) => e.event === name)?._count._all ?? 0;
  const formRows = [...new Set(forms.map((x) => x.target).filter((x): x is string => Boolean(x)))].map((target) => {
    const value = (event: string) => forms.filter((x) => x.target === target && x.event === event).length;
    const started = value("form_start");
    const succeeded = value("form_success");
    return { target, started, submitted: value("form_submit"), succeeded, invalid: value("form_invalid"), stuck: value("form_stuck"), conversion: started ? Math.round(succeeded / started * 100) : 0 };
  }).sort((a, b) => b.started - a.started);
  const maxPage = Math.max(1, ...pages.map((x) => x._count._all));
  const totalEvents = events.reduce((sum, e) => sum + e._count._all, 0);
  const deviceSessions = devices.reduce<Record<string, number>>((counts, row) => {
    counts[row.device] = (counts[row.device] ?? 0) + 1;
    return counts;
  }, {});

  return (
    <div className="mx-auto max-w-5xl space-y-6" data-testid="product-analytics">
      <Link href="/admin" className="text-sm text-brand underline">‹ Safety team dashboard</Link>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="eyebrow">Wedaj · product usage</p><h1 className="text-2xl font-bold">User analytics</h1><p className="mt-1 text-sm muted">Aggregate behavior only. No names, message text, contact details or precise location.</p></div>
        <nav aria-label="Date range" className="flex gap-1 rounded-full bg-soft p-1">
          {[7, 30, 90].map((n) => <Link key={n} href={`/admin/analytics?days=${n}`} aria-current={days === n ? "page" : undefined} className={`rounded-full px-3 py-1.5 text-sm ${days === n ? "bg-white font-semibold shadow-sm" : "muted"}`}>{n} days</Link>)}
        </nav>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Overview metrics">
        {[["Visitors", sessions.length], ["Signed-in users", users.length], ["Page views", count("page_view")], ["UI interactions", count("click") + count("control_change")]].map(([label, value]) => <article key={label} className="card"><p className="text-sm muted">{label}</p><p className="mt-1 text-2xl font-bold" data-testid={`metric-${String(label).toLowerCase().replaceAll(" ", "-")}`}>{Number(value).toLocaleString()}</p></article>)}
      </section>

      <section className="card space-y-3">
        <div><h2 className="text-lg font-bold">Where people get stuck</h2><p className="text-sm muted">A form is marked stuck if it was started and stayed open for 90 seconds. Success means the form finished and moved forward.</p></div>
        {formRows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead><tr className="border-b border-line text-muted"><th className="py-2">Flow</th><th>Started</th><th>Submitted</th><th>Finished</th><th>Invalid</th><th>Stuck</th><th>Finish rate</th></tr></thead><tbody>{formRows.map((r) => <tr key={r.target} className="border-b border-line/60"><th className="py-2 font-medium">{r.target.replace("_form", "")}</th><td>{r.started}</td><td>{r.submitted}</td><td>{r.succeeded}</td><td>{r.invalid}</td><td>{r.stuck}</td><td>{r.conversion}%</td></tr>)}</tbody></table></div> : <p className="text-sm muted">No form activity yet.</p>}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-3"><h2 className="text-lg font-bold">Most visited screens</h2>{pages.length ? <ol className="space-y-2">{pages.map((x) => <li key={x.route}><div className="flex justify-between gap-3 text-sm"><code>{x.route}</code><strong>{x._count._all}</strong></div><div className="mt-1 h-2 rounded-full bg-soft"><div className="h-2 rounded-full bg-brand" style={{ width: `${Math.max(3, x._count._all / maxPage * 100)}%` }} /></div></li>)}</ol> : <p className="text-sm muted">No page views yet.</p>}</section>
        <section className="card space-y-3"><div><h2 className="text-lg font-bold">Actions and friction</h2><p className="text-sm muted">Named clicks, filter changes, and repeated taps, grouped by screen and action type.</p></div><div className="flex flex-wrap gap-2 text-xs">{[["Repeat clicks", count("rage_click")], ["Invalid forms", count("form_invalid")], ["Forms stuck", count("form_stuck")], ["Push enabled", count("push_on")], ["App installs", count("install_accept")]].map(([label, value]) => <span key={label} className="rounded-full bg-soft px-3 py-1.5">{label}: <strong>{value}</strong></span>)}</div>{clicks.length ? <ul className="max-h-[32rem] divide-y divide-line overflow-y-auto text-sm">{clicks.map((x) => <li key={`${x.route}:${x.target ?? "unlabeled"}:${x.event}`} className="flex justify-between gap-3 py-2"><span><span className="font-medium">{x.target ?? "Unlabeled action"}</span><span className="ml-2 muted">{x.route} · {x.event === "control_change" ? "selection" : x.event === "rage_click" ? "repeat tap" : x.event === "click" ? "click" : x.event.replaceAll("_", " ")}</span></span><strong>{x._count._all}</strong></li>)}</ul> : <p className="text-sm muted">No actions yet.</p>}<p className="text-xs muted">Average active page time: {Math.round((avgTime._avg.durationMs ?? 0) / 1000)} sec · tracked events: {totalEvents.toLocaleString()}</p></section>
      </div>

      <section className="card"><h2 className="mb-2 text-lg font-bold">Devices</h2><div className="flex flex-wrap gap-3 text-sm">{Object.entries(deviceSessions).map(([device, total]) => <span key={device}>{device}: <strong>{total}</strong> sessions</span>)}</div></section>
    </div>
  );
}
