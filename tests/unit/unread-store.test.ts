import { describe, expect, it } from "vitest";
import { shouldPopUp, unreadStore } from "@/lib/unread-store";

const latest = { id: "c1", from: "Hanna", at: "2026-12-04T10:00:00.000Z" };

describe("live unread messages", () => {
  it("pops up only for a message newer than the last one seen", () => {
    expect(shouldPopUp(null, latest, "/")).toBe(true);
    expect(shouldPopUp("2026-12-04T09:00:00.000Z", latest, "/")).toBe(true);
    expect(shouldPopUp("2026-12-04T10:00:00.000Z", latest, "/")).toBe(false);
    expect(shouldPopUp(null, null, "/")).toBe(false);
  });
  it("never pops up while that chat is open", () => {
    expect(shouldPopUp(null, latest, "/messages/c1")).toBe(false);
    expect(shouldPopUp(null, latest, "/messages/c2")).toBe(true);
  });
  it("tells listeners only when the count or newest message changes", () => {
    let calls = 0;
    const off = unreadStore.subscribe(() => calls++);
    unreadStore.set({ count: 1, latest });
    unreadStore.set({ count: 1, latest });
    unreadStore.set({ count: 2, latest: { ...latest, at: "2026-12-04T11:00:00.000Z" } });
    off();
    expect(calls).toBe(2);
    expect(unreadStore.get()).toMatchObject({ count: 2, ready: true });
  });
});
