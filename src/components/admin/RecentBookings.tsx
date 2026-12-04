"use client";
import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatEtb } from "@/lib/pricing";

type Row = { id: string; booked: string; meets: string; customer: string; friend: string; activity: string; hours: number; total: number; status: string };
type Key = "booked" | "meets" | "customer" | "friend" | "activity" | "total" | "status";
const COLS: { key: Key; label: string; num?: boolean }[] = [
  { key: "booked", label: "Booked" },
  { key: "meets", label: "Meets" },
  { key: "customer", label: "Customer" },
  { key: "friend", label: "Local friend" },
  { key: "activity", label: "Activity" },
  { key: "total", label: "Total", num: true },
  { key: "status", label: "Status" },
];
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Addis_Ababa" });

/** The latest bookings in the chosen period. Tap a column heading to sort by it. */
export function RecentBookings({ rows }: { rows: Row[] }) {
  const [sort, setSort] = useState<{ key: Key; asc: boolean }>({ key: "booked", asc: false });
  const sorted = [...rows].sort((a, b) => {
    const x = a[sort.key], y = b[sort.key];
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
    return sort.asc ? c : -c;
  });
  return (
    <div className="card !p-0" data-testid="recent-bookings">
      <h3 className="px-4 pt-4 font-semibold">Latest bookings{rows.length ? ` (${rows.length})` : ""}</h3>
      {rows.length === 0 ? <p className="px-4 pb-4 pt-2 text-sm text-muted">No bookings in this period.</p> : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-muted">
                {COLS.map((c) => {
                  const on = sort.key === c.key;
                  return (
                    <th key={c.key} scope="col" aria-sort={on ? (sort.asc ? "ascending" : "descending") : "none"} className={`px-4 py-2 font-medium ${c.num ? "text-right" : ""}`}>
                      <button type="button" className="font-medium hover:text-ink" onClick={() => setSort({ key: c.key, asc: on ? !sort.asc : c.key === "customer" || c.key === "friend" || c.key === "activity" })}>
                        {c.label}<span aria-hidden="true">{on ? (sort.asc ? " ↑" : " ↓") : ""}</span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0 hover:bg-soft">
                  <td className="whitespace-nowrap px-4 py-2"><Link href={`/bookings/${r.id}`} className="text-brand underline">{when(r.booked)}</Link></td>
                  <td className="whitespace-nowrap px-4 py-2">{when(r.meets)}</td>
                  <td className="px-4 py-2">{r.customer}</td>
                  <td className="px-4 py-2">{r.friend}</td>
                  <td className="px-4 py-2">{r.activity} · {r.hours} h</td>
                  <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{formatEtb(r.total)}</td>
                  <td className="px-4 py-2"><StatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
