const STYLES: Record<string, string> = {
  REQUESTED: "bg-accent-soft text-accent-dark",
  ACCEPTED: "bg-blue-100 text-blue-900",
  PAID: "bg-brand-soft text-brand-dark",
  IN_PROGRESS: "bg-brand-soft text-brand-dark",
  COMPLETED: "bg-line text-ink",
  ENDED_EARLY: "bg-line text-ink",
  CANCELLED: "bg-soft text-muted",
  DECLINED: "bg-soft text-muted",
  EXPIRED: "bg-soft text-ink",
  HELD: "bg-brand-soft text-brand-dark",
  PENDING: "bg-accent-soft text-accent-dark",
  RELEASED: "bg-line text-ink",
  FROZEN: "bg-red-100 text-red-900",
  REFUNDED: "bg-purple-100 text-purple-900",
};

const LABELS: Record<string, string> = {
  REQUESTED: "Waiting for local friend",
  ACCEPTED: "Accepted: pay to confirm",
  PAID: "Confirmed",
  IN_PROGRESS: "Meeting in progress",
  COMPLETED: "Completed",
  ENDED_EARLY: "Ended early",
  CANCELLED: "Cancelled",
  DECLINED: "Declined",
  EXPIRED: "Expired, not answered",
  HELD: "Payment confirmed · payout pending",
  PENDING: "Awaiting payment confirmation",
  RELEASED: "Paid out",
  FROZEN: "Frozen (under review)",
  REFUNDED: "Refunded",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-sm font-semibold ${STYLES[status] ?? "bg-soft"}`}>
      {LABELS[status] ?? status}
    </span>
  );
}
