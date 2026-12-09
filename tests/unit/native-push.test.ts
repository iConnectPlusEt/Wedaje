import { beforeEach, describe, expect, it } from "vitest";
import { fakeNativePushes, nativePushReady, sendNativePush } from "@/lib/adapters/nativepush";

describe("native push (FCM) adapter", () => {
  beforeEach(() => {
    process.env.PUSH_FAKE = "true";
    fakeNativePushes.length = 0;
  });

  it("in fake mode it reports ready and records the push instead of sending it", async () => {
    expect(await nativePushReady()).toBe(true);
    const r = await sendNativePush("device-token-123", { title: "New booking request", body: "Liya wants to meet", url: "/bookings/b1" });
    expect(r).toBe("sent");
    expect(fakeNativePushes).toHaveLength(1);
    expect(fakeNativePushes[0]).toMatchObject({ token: "device-token-123", title: "New booking request", url: "/bookings/b1" });
  });

  it("carries no message body text beyond what it was given (no leaking)", async () => {
    await sendNativePush("tok", { title: "New message", body: "Abel sent you a message.", url: "/messages/c1" });
    expect(fakeNativePushes[0].body).toBe("Abel sent you a message.");
  });
});
