import { describe, expect, it } from "vitest";
import { isReviewPublic, lastActiveLabel, replyLabel, responseRate, typicalReplyMinutes } from "@/lib/trust";

const t0 = new Date("2027-05-01T08:00:00Z");
const after = (min: number) => new Date(t0.getTime() + min * 60000);
const req = (status: string, minutes: number | null) => ({ createdAt: t0, respondedAt: minutes == null ? null : after(minutes), status });

describe("responseRate", () => {
  it("needs at least 3 decided requests", () => {
    expect(responseRate([req("PAID", 10), req("EXPIRED", null)])).toBeNull();
  });
  it("counts answered requests, not expired ones, and ignores ones still waiting", () => {
    expect(responseRate([req("PAID", 10), req("DECLINED", 30), req("EXPIRED", null), req("EXPIRED", null), req("REQUESTED", null)])).toBe(50);
  });
});

describe("typicalReplyMinutes and labels", () => {
  it("uses the median and turns it into plain words", () => {
    const m = typicalReplyMinutes([req("PAID", 10), req("PAID", 50), req("DECLINED", 600)]);
    expect(m).toBe(50);
    expect(replyLabel(m)).toBe("Usually replies within an hour");
    expect(replyLabel(300)).toBe("Usually replies within a few hours");
    expect(replyLabel(null)).toBeNull();
  });
  it("describes last activity", () => {
    const now = new Date("2027-05-10T12:00:00Z");
    expect(lastActiveLabel(new Date("2027-05-10T08:00:00Z"), now)).toBe("Active today");
    expect(lastActiveLabel(new Date("2027-05-07T08:00:00Z"), now)).toBe("Active 3 days ago");
    expect(lastActiveLabel(new Date("2027-04-01T08:00:00Z"), now)).toBe("Not active recently");
    expect(lastActiveLabel(null, now)).toBeNull();
  });
});

describe("isReviewPublic", () => {
  const review = { bookingId: "b1", authorId: "a", createdAt: t0 };
  it("stays hidden until the other person reviews, or 14 days pass", () => {
    expect(isReviewPublic(review, [{ authorId: "a" }], after(60))).toBe(false);
    expect(isReviewPublic(review, [{ authorId: "a" }, { authorId: "b" }], after(60))).toBe(true);
    expect(isReviewPublic(review, [{ authorId: "a" }], new Date(t0.getTime() + 15 * 86400000))).toBe(true);
  });
});
