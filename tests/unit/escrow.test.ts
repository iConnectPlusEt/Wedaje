import { describe, expect, it } from "vitest";
import { nextEscrowStatus, EscrowError } from "@/lib/escrow";

describe("escrow state machine", () => {
  it("releases a held payment when the meeting finishes", () => {
    expect(nextEscrowStatus("HELD", "MEETING_FINISHED")).toBe("RELEASED");
  });
  it("freezes on a report and stays frozen when the meeting finishes", () => {
    const frozen = nextEscrowStatus("HELD", "REPORT_FILED");
    expect(frozen).toBe("FROZEN");
    expect(nextEscrowStatus(frozen, "MEETING_FINISHED")).toBe("FROZEN");
  });
  it("lets only an admin decide a frozen payment", () => {
    expect(nextEscrowStatus("FROZEN", "ADMIN_REFUND")).toBe("REFUNDED");
    expect(nextEscrowStatus("FROZEN", "ADMIN_RELEASE")).toBe("RELEASED");
  });
  it("refunds a cancellation before the meeting", () => {
    expect(nextEscrowStatus("HELD", "CANCELLED_BEFORE_START")).toBe("REFUNDED");
  });
  it("refuses impossible moves", () => {
    expect(() => nextEscrowStatus("RELEASED", "ADMIN_REFUND")).toThrow(EscrowError);
    expect(() => nextEscrowStatus("REFUNDED", "MEETING_FINISHED")).toThrow(EscrowError);
  });
});
