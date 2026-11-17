// Escrow state machine for a booking's payment.
// HELD: customer paid, money waits. RELEASED: paid out to companion.
// FROZEN: a report is open; only an admin can decide. REFUNDED: back to customer.

export type EscrowStatus = "HELD" | "RELEASED" | "FROZEN" | "REFUNDED";
export type EscrowEvent =
  | "MEETING_FINISHED" // both checked in and the meeting ended (on time or early)
  | "REPORT_FILED"
  | "ADMIN_RELEASE"
  | "ADMIN_REFUND"
  | "CANCELLED_BEFORE_START";

const TRANSITIONS: Record<EscrowStatus, Partial<Record<EscrowEvent, EscrowStatus>>> = {
  HELD: {
    MEETING_FINISHED: "RELEASED",
    REPORT_FILED: "FROZEN",
    ADMIN_RELEASE: "RELEASED",
    ADMIN_REFUND: "REFUNDED",
    CANCELLED_BEFORE_START: "REFUNDED",
  },
  FROZEN: {
    ADMIN_RELEASE: "RELEASED",
    ADMIN_REFUND: "REFUNDED",
    REPORT_FILED: "FROZEN",
    MEETING_FINISHED: "FROZEN", // a finished meeting does not unfreeze a reported payment
  },
  RELEASED: {
    // Money already paid out. A later report is still recorded, but the payout cannot be pulled back here.
    REPORT_FILED: "RELEASED",
  },
  REFUNDED: {
    REPORT_FILED: "REFUNDED",
  },
};

export class EscrowError extends Error {}

export function nextEscrowStatus(current: EscrowStatus, event: EscrowEvent): EscrowStatus {
  const next = TRANSITIONS[current]?.[event];
  if (!next) throw new EscrowError(`Cannot apply ${event} to a payment that is ${current}`);
  return next;
}

export function canTransition(current: EscrowStatus, event: EscrowEvent): boolean {
  return Boolean(TRANSITIONS[current]?.[event]);
}
