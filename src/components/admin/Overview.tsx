import Link from "next/link";
import { RANGES, type Overview } from "@/lib/admin-stats";
import { formatEtb } from "@/lib/pricing";
import { RecentBookings } from "./RecentBookings";

// Two series at most per chart: deep green (the brand) and blue. Checked for colour-blind separation (ΔE 21).
const SERIES = { a: "var(--color-mint-deep)", b: "var(--color-accent-2)" } as const;

const fmtDay = (k: string, withMonth = true) => {
  const d = new Date(`${k}T00:00:00Z`);
  return d.toLocaleDateString("en-GB", { day: "numeric", ...(withMonth ? { month: "short" } : {}), timeZone: "UTC" });
};

/** A round top for the y-axis: 1, 2, 5, 10, 20, 50 … */
function niceMax(n: number) {
  if (n <= 4) return Math.max(n, 2);
  const p = 10 ** Math.floor(Math.log10(n));
  return [1, 2, 5, 10].map((m) => m * p).find((m) => m >= n)!;
}

function Change({ pct, prev, fmt }: { pct: number | null; prev: number; fmt: (n: number) => string }) {
  if (pct === null) return <span className="text-sm text-muted">{fmt(prev)} in the period before</span>;
  const up = pct >= 0;
  return (
    <span className={`text-sm font-semibold ${up ? "text-brand" : "text-danger"}`}>
      <span aria-hidden="true">{up ? "↑" : "↓"}</span> {Math.abs(pct)}% <span className="font-medium text-muted">vs the period before</span>
    </span>
  );
}

function Kpi({ label, value, pct, prev, fmt = (n) => n.toLocaleString("en-US"), note, testid }: { label: string; value: string; pct: number | null; prev: number; fmt?: (n: number) => string; note?: string; testid: string }) {
  return (
    <div className="card flex flex-col gap-1" data-testid={testid}>
      <span className="text-sm font-medium text-muted">{label}</span>
      <strong className="text-3xl leading-tight tabular-nums">{value}</strong>
      <Change pct={pct} prev={prev} fmt={fmt} />
      {note && <span className="text-sm text-muted">{note}</span>}
    </div>
  );
}

const W = 360, H = 180, L = 28, R = 8, T = 10, B = 24;

/** Shared frame: recessive hairline grid on one baseline, three y labels, first / middle / last day. */
function Frame({ keys, max, children }: { keys: string[]; max: number; children: React.ReactNode }) {
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, max / 2, max];
  const pick = [0, Math.floor((keys.length - 1) / 2), keys.length - 1];
  const x = (i: number) => L + ((W - L - R) * (i + 0.5)) / keys.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--color-rule)" strokeWidth="1" />
          <text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="var(--color-muted)">{Number.isInteger(t) ? t : ""}</text>
        </g>
      ))}
      {pick.map((i) => (
        <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? "start" : i === keys.length - 1 ? "end" : "middle"} fontSize="10" fill="var(--color-muted)">{fmtDay(keys[i])}</text>
      ))}
      {children}
    </svg>
  );
}

/** Daily lines (requests and meetings held), with a hover column per day. */
function LineChart({ keys, a, b, labels }: { keys: string[]; a: number[]; b: number[]; labels: [string, string] }) {
  const max = niceMax(Math.max(...a, ...b));
  const y = (v: number) => T + (H - T - B) * (1 - v / max);
  const x = (i: number) => L + ((W - L - R) * (i + 0.5)) / keys.length;
  const path = (s: number[]) => s.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const last = keys.length - 1;
  const slot = (W - L - R) / keys.length;
  return (
    <Frame keys={keys} max={max}>
      {[{ s: a, c: SERIES.a }, { s: b, c: SERIES.b }].map(({ s, c }) => (
        <g key={c}>
          <path d={path(s)} fill="none" stroke={c} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(last)} cy={y(s[last])} r="4" fill={c} stroke="var(--color-card)" strokeWidth="2" />
        </g>
      ))}
      {keys.map((k, i) => (
        <rect key={k} className="chart-hit" x={L + slot * i} y={T} width={slot} height={H - T - B}>
          <title>{`${fmtDay(k)}: ${a[i]} ${labels[0].toLowerCase()}, ${b[i]} ${labels[1].toLowerCase()}`}</title>
        </rect>
      ))}
    </Frame>
  );
}

/** Stacked daily columns (sign-ups by role): 24 px wide at most, 2 px paper gap between parts, 4 px round top. */
function StackedColumns({ keys, a, b, labels }: { keys: string[]; a: number[]; b: number[]; labels: [string, string] }) {
  const max = niceMax(Math.max(...a.map((v, i) => v + b[i])));
  const span = H - T - B;
  const slot = (W - L - R) / keys.length;
  const bw = Math.min(24, Math.max(2, slot - 2));
  const h = (v: number) => (span * v) / max;
  return (
    <Frame keys={keys} max={max}>
      {keys.map((k, i) => {
        const cx = L + slot * i + (slot - bw) / 2;
        const ha = h(a[i]), hb = h(b[i]);
        const gap = a[i] && b[i] ? 2 : 0;
        const base = T + span;
        const r = Math.min(4, bw / 2);
        return (
          <g key={k}>
            {a[i] > 0 && <path d={col(cx, base, bw, ha, b[i] ? 0 : r)} fill={SERIES.a} />}
            {b[i] > 0 && <path d={col(cx, base - ha - gap, bw, Math.max(1, hb - gap), r)} fill={SERIES.b} />}
            <rect className="chart-hit" x={L + slot * i} y={T} width={slot} height={span}>
              <title>{`${fmtDay(k)}: ${a[i]} ${labels[0].toLowerCase()}, ${b[i]} ${labels[1].toLowerCase()}`}</title>
            </rect>
          </g>
        );
      })}
    </Frame>
  );
}
/** A column from the baseline up, square at the bottom, rounded `r` at the top. */
function col(x: number, base: number, w: number, h: number, r: number) {
  if (h <= 0) return "";
  r = Math.min(r, h);
  const top = base - h;
  return `M${x},${base}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${base}Z`;
}

/** Horizontal bars for a ranked list. Values sit in ink beside the bar, never inside it. */
function Bars({ rows, testid, empty }: { rows: { label: string; n: number }[]; testid: string; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  if (!rows.some((r) => r.n)) return <p className="text-sm text-muted" data-testid={testid}>{empty}</p>;
  return (
    <ul className="space-y-2.5" data-testid={testid}>
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,11.5rem)_1fr_2.5rem] items-center gap-3 text-sm" title={`${r.label}: ${r.n}`}>
          <span className="truncate">{r.label}</span>
          <span className="h-3 rounded-r-[4px] bg-brand" style={{ width: `${r.n ? Math.max(2, (r.n / max) * 100) : 0}%` }} />
          <span className="text-right font-semibold tabular-nums">{r.n}</span>
        </li>
      ))}
    </ul>
  );
}

function Legend({ items }: { items: [string, string][] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {items.map(([label, c]) => (
        <li key={label} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} aria-hidden="true" />{label}</li>
      ))}
    </ul>
  );
}

function DayTable({ keys, cols }: { keys: string[]; cols: [string, number[]][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-muted">See the numbers</summary>
      <div className="mt-2 max-h-56 overflow-auto">
        <table className="w-full tabular-nums">
          <thead><tr className="text-left text-muted"><th className="py-1 font-medium">Day</th>{cols.map(([l]) => <th key={l} className="py-1 text-right font-medium">{l}</th>)}</tr></thead>
          <tbody>
            {keys.map((k, i) => (
              <tr key={k} className="border-t border-line"><td className="py-1">{fmtDay(k)}</td>{cols.map(([l, v]) => <td key={l} className="py-1 text-right">{v[i]}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function AdminOverview({ o }: { o: Overview }) {
  const { kpis, side, daily } = o;
  const sum = (s: number[]) => s.reduce((x, y) => x + y, 0);
  return (
    <section id="overview" data-testid="admin-overview" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">How Wedaj is doing</h2>
          <p className="text-sm text-muted">{fmtDay(daily.keys[0])} to {fmtDay(daily.keys[daily.keys.length - 1])}, Addis time. Live from the database. Each booking counts on the day it was requested.</p>
        </div>
        <nav aria-label="Time range" className="flex rounded-full bg-soft p-1" data-testid="overview-range">
          {RANGES.map((r) => (
            <Link key={r} href={`/admin?range=${r}#overview`} scroll={false} aria-current={o.range === r ? "page" : undefined}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold ${o.range === r ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"}`}>
              {r} days
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi testid="kpi-signups" label="New sign-ups" value={kpis.signups.value.toLocaleString("en-US")} pct={kpis.signups.change} prev={kpis.signups.prev} note={`${kpis.signups.friends} local friends`} />
        <Kpi testid="kpi-requests" label="Booking requests" value={kpis.requests.value.toLocaleString("en-US")} pct={kpis.requests.change} prev={kpis.requests.prev} />
        <Kpi testid="kpi-held" label="Meetings held" value={kpis.held.value.toLocaleString("en-US")} pct={kpis.held.change} prev={kpis.held.prev}
          note={kpis.requests.value ? `${Math.round((kpis.held.value / kpis.requests.value) * 100)}% of requests` : undefined} />
        <Kpi testid="kpi-fees" label="Wedaj fees earned" value={formatEtb(kpis.fees.value)} pct={kpis.fees.change} prev={kpis.fees.prev} fmt={(n) => formatEtb(n)} note={`on ${formatEtb(kpis.fees.meetingValue)} of meetings`} />
      </div>

      <dl className="card grid grid-cols-2 gap-3 !py-3 text-sm sm:grid-cols-4" data-testid="overview-side">
        <div><dt className="text-muted">Average rating</dt><dd className="text-lg font-semibold">{side.rating ?? "–"}{side.rating ? <span className="text-sm font-medium text-muted"> / 5 · {side.reviews} reviews</span> : null}</dd></div>
        <div><dt className="text-muted">Requests accepted</dt><dd className="text-lg font-semibold">{side.acceptRate === null ? "–" : `${side.acceptRate}%`}<span className="text-sm font-medium text-muted"> of yes-or-no answers</span></dd></div>
        <div><dt className="text-muted">Safety alerts</dt><dd className="text-lg font-semibold">{side.alerts}<span className="text-sm font-medium text-muted"> · {side.sos} SOS</span></dd></div>
        <div><dt className="text-muted">Bookable local friends</dt><dd className="text-lg font-semibold">{o.supply[3].n}<span className="text-sm font-medium text-muted"> of {o.supply[0].n}</span></dd></div>
      </dl>

      <div className="grid gap-3 lg:grid-cols-2">
        <figure className="card space-y-3" data-testid="chart-bookings">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold">Bookings per day</h3>
            <Legend items={[[`Requests (${sum(daily.requests)})`, SERIES.a], [`Held (${sum(daily.held)})`, SERIES.b]]} />
          </figcaption>
          <LineChart keys={daily.keys} a={daily.requests} b={daily.held} labels={["Requests", "Held"]} />
          <DayTable keys={daily.keys} cols={[["Requests", daily.requests], ["Held", daily.held]]} />
        </figure>
        <figure className="card space-y-3" data-testid="chart-signups">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold">Sign-ups per day</h3>
            <Legend items={[[`Customers (${sum(daily.customers)})`, SERIES.a], [`Local friends (${sum(daily.friends)})`, SERIES.b]]} />
          </figcaption>
          <StackedColumns keys={daily.keys} a={daily.customers} b={daily.friends} labels={["Customers", "Local friends"]} />
          <DayTable keys={daily.keys} cols={[["Customers", daily.customers], ["Local friends", daily.friends]]} />
        </figure>
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <figure className="card space-y-3">
          <h3 className="font-semibold">What happened to requests</h3>
          <Bars rows={o.outcomes} testid="chart-outcomes" empty="No requests in this period." />
        </figure>
        <figure className="card space-y-3">
          <h3 className="font-semibold">Most booked activities</h3>
          <Bars rows={o.activities} testid="chart-activities" empty="No requests in this period." />
        </figure>
        <figure className="card space-y-3">
          <h3 className="font-semibold">Local friends today</h3>
          <Bars rows={o.supply} testid="chart-supply" empty="No local friends yet." />
          <p className="text-sm text-muted">Each row counts local friends who are not banned. “Taking bookings” means ID approved and marked available. Profiles with a photo show up best in search.</p>
        </figure>
      </div>

      <RecentBookings rows={o.recent} />
    </section>
  );
}
