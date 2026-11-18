const STYLES: Record<string, string> = {
  REQUESTED: "bg-amber-100 text-amber-900",
  ACCEPTED: "bg-blue-100 text-blue-900",
  PAID: "bg-green-100 text-green-900",
  IN_PROGRESS: "bg-emerald-200 text-emerald-950",
  COMPLETED: "bg-stone-200 text-stone-800",
  ENDED_EARLY: "bg-stone-200 text-stone-800",
  CANCELLED: "bg-stone-100 text-stone-500",
  DECLINED: "bg-stone-100 text-stone-500",
  EXPIRED: "bg-stone-100 text-stone-600",
  HELD: "bg-green-100 text-green-900",
  RELEASED: "bg-stone-200 text-stone-800",
  FROZEN: "bg-red-100 text-red-900",
  REFUNDED: "bg-purple-100 text-purple-900",
};

const LABELS: Record<string, string> = {
  REQUESTED: "Waiting for companion",
  ACCEPTED: "Accepted: pay to confirm",
  PAID: "Confirmed",
  IN_PROGRESS: "Meeting in progress",
  COMPLETED: "Completed",
  ENDED_EARLY: "Ended early",
  CANCELLED: "Cancelled",
  DECLINED: "Declined",
  EXPIRED: "Expired, not answered",
  HELD: "Money held safely",
  RELEASED: "Paid out",
  FROZEN: "Frozen (under review)",
  REFUNDED: "Refunded",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${STYLES[status] ?? "bg-stone-100"}`}>
      {LABELS[status] ?? status}
    </span>
  );
}
