import { describe, expect, it } from "vitest";
import { notificationText, reminderDue, safetyText, shouldNotifyMessage, MESSAGE_NOTIFY_GAP_MS } from "@/lib/notify/texts";
import { derivedSecret, open, sameSecret, seal } from "@/lib/secret-box";
import { looksLikeBotToken } from "@/lib/adapters/telegram";

describe("notification texts", () => {
  it("booking request in English and Amharic, with a link to the booking", () => {
    const e = { kind: "BOOKING_REQUEST" as const, bookingId: "b1", from: "Liya", when: "Sat 6 Dec, 10:00", activity: "Coffee and conversation", activityAm: "ቡና እና ወሬ" };
    const en = notificationText(e, "en");
    expect(en.title).toBe("New booking request");
    expect(en.body).toContain("Liya");
    expect(en.body).toContain("coffee and conversation");
    expect(en.url).toBe("/bookings/b1");
    const am = notificationText(e, "am");
    expect(am.title).toBe("አዲስ የቀጠሮ ጥያቄ");
    expect(am.body).toContain("ቡና እና ወሬ");
  });

  it("a message notification never contains the message text", () => {
    const t = notificationText({ kind: "MESSAGE", from: "Abel", url: "/messages/c1" }, "en");
    expect(t.body).toBe("Abel sent you a message.");
    expect(t.url).toBe("/messages/c1");
  });

  it("every event has an English and an Amharic title", () => {
    const events = [
      { kind: "BOOKING_ACCEPTED", bookingId: "b", by: "A", when: "w" },
      { kind: "BOOKING_DECLINED", bookingId: "b", by: "A" },
      { kind: "TIME_SUGGESTED", bookingId: "b", by: "A", when: "w" },
      { kind: "BOOKING_CANCELLED", bookingId: "b", by: "A", when: "w" },
      { kind: "REMINDER", bookingId: "b", with: "A", when: "w", place: "Tomoca" },
      { kind: "ID_APPROVED", companion: true },
      { kind: "ID_APPROVED", companion: false },
      { kind: "ID_REJECTED" },
    ] as const;
    for (const e of events) {
      expect(notificationText(e, "en").title).toMatch(/[a-z]/i);
      expect(notificationText(e, "am").title).toMatch(/[ሀ-፿]/u);
    }
  });

  it("English texts say local friend, never companion", () => {
    const t = notificationText({ kind: "BOOKING_DECLINED", bookingId: "b", by: "A" }, "en");
    expect(t.body).toContain("local friend");
    expect(t.body.toLowerCase()).not.toContain("companion");
  });
});

describe("safety alert text", () => {
  const base = { raisedBy: "Hana", raisedByPhone: "0911000001", other: "Dawit", otherPhone: "0911000002", place: "Tomoca, Piassa", when: "Sat 10:00", adminUrl: "https://wedaj.netlify.app/admin" };

  it("SOS includes who, the other person, place, map link and trusted contact", () => {
    const t = safetyText({ ...base, type: "SOS", lat: 9.0301, lng: 38.7469, trustedContact: "0911999999" });
    expect(t.title).toContain("SOS");
    expect(t.body).toContain("Hana (0911000001)");
    expect(t.body).toContain("Dawit (0911000002)");
    expect(t.body).toContain("Tomoca, Piassa");
    expect(t.mapUrl).toBe("https://maps.google.com/?q=9.030100,38.746900");
    expect(t.body).toContain(t.mapUrl!);
    expect(t.body).toContain("Trusted contact: 0911999999");
    expect(t.body).toContain("/admin");
  });

  it("says when no location was shared", () => {
    expect(safetyText({ ...base, type: "SOS" }).body).toContain("Location: not shared");
  });

  it("'I need to leave' reminds the team that the other person was not told", () => {
    expect(safetyText({ ...base, type: "LEAVE" }).body).toContain("NOT told");
  });
});

describe("message throttle and reminders", () => {
  const now = new Date("2026-12-01T10:00:00Z");
  it("one message notification per 10 minutes", () => {
    expect(shouldNotifyMessage(null, now)).toBe(true);
    expect(shouldNotifyMessage(new Date(now.getTime() - 60_000), now)).toBe(false);
    expect(shouldNotifyMessage(new Date(now.getTime() - MESSAGE_NOTIFY_GAP_MS), now)).toBe(true);
  });

  it("reminder within the hour before a confirmed meeting, only once", () => {
    const in30 = new Date(now.getTime() + 30 * 60_000);
    expect(reminderDue({ startAt: in30, reminderSentAt: null, status: "PAID" }, now)).toBe(true);
    expect(reminderDue({ startAt: in30, reminderSentAt: now, status: "PAID" }, now)).toBe(false);
    expect(reminderDue({ startAt: in30, reminderSentAt: null, status: "REQUESTED" }, now)).toBe(false);
    expect(reminderDue({ startAt: new Date(now.getTime() + 2 * 3600_000), reminderSentAt: null, status: "PAID" }, now)).toBe(false);
    expect(reminderDue({ startAt: new Date(now.getTime() - 60_000), reminderSentAt: null, status: "PAID" }, now)).toBe(false);
  });
});

describe("secrets", () => {
  it("seals and opens; a changed box can't be opened", () => {
    const box = seal("123456789:AAEsecret-token-value-0000000000000");
    expect(box).not.toContain("secret");
    expect(open(box)).toBe("123456789:AAEsecret-token-value-0000000000000");
    expect(open(box.slice(0, -2) + "xx")).toBeNull();
    expect(open("nonsense")).toBeNull();
  });

  it("derived secrets differ per purpose and compare safely", () => {
    expect(derivedSecret("cron")).toMatch(/^[0-9a-f]{64}$/);
    expect(derivedSecret("cron")).not.toBe(derivedSecret("telegram-webhook"));
    expect(sameSecret(derivedSecret("cron"), derivedSecret("cron"))).toBe(true);
    expect(sameSecret("wrong", derivedSecret("cron"))).toBe(false);
    expect(sameSecret(null, derivedSecret("cron"))).toBe(false);
  });

  it("recognises a Telegram bot token", () => {
    expect(looksLikeBotToken("123456789:AAEhBP0av28tY1ZDaFhSBjtgldOk_ExYsZs")).toBe(true);
    expect(looksLikeBotToken("hello")).toBe(false);
    expect(looksLikeBotToken("123:short")).toBe(false);
  });
});
