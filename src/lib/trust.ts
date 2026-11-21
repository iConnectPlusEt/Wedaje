// Trust signals shown on companion cards and profiles. Pure functions, unit tested.
// Computed from real platform activity only; with too little data we say so instead of showing a number.

export type RequestRecord = { createdAt: Date; respondedAt: Date | null; status: string };

export const MIN_REQUESTS_FOR_RATE = 3;

/** Share of requests the companion answered (accepted, declined or suggested a time) before they expired. */
export function responseRate(requests: RequestRecord[]): number | null {
  const decided = requests.filter((r) => r.status !== "REQUESTED" || r.respondedAt);
  if (decided.length < MIN_REQUESTS_FOR_RATE) return null;
  const answered = decided.filter((r) => r.respondedAt).length;
  return Math.round((answered / decided.length) * 100);
}

/** Median minutes between a request and the companion's answer. */
export function typicalReplyMinutes(requests: RequestRecord[]): number | null {
  const mins = requests.filter((r) => r.respondedAt).map((r) => (r.respondedAt!.getTime() - r.createdAt.getTime()) / 60000).sort((a, b) => a - b);
  if (mins.length < MIN_REQUESTS_FOR_RATE) return null;
  const mid = Math.floor(mins.length / 2);
  return Math.round(mins.length % 2 ? mins[mid] : (mins[mid - 1] + mins[mid]) / 2);
}

export function replyLabel(minutes: number | null, lang = "en"): string | null {
  if (minutes == null) return null;
  const am = lang === "am";
  if (minutes < 60) return am ? "ብዙ ጊዜ በአንድ ሰዓት ውስጥ ይመልሳሉ" : "Usually replies within an hour";
  if (minutes < 6 * 60) return am ? "ብዙ ጊዜ በጥቂት ሰዓታት ውስጥ ይመልሳሉ" : "Usually replies within a few hours";
  return am ? "ብዙ ጊዜ በአንድ ቀን ውስጥ ይመልሳሉ" : "Usually replies within a day";
}

export function lastActiveLabel(lastActiveAt: Date | null | undefined, now = new Date(), lang = "en"): string | null {
  if (!lastActiveAt) return null;
  const am = lang === "am";
  const days = Math.floor((now.getTime() - lastActiveAt.getTime()) / 86400000);
  if (days <= 0) return am ? "ዛሬ ንቁ ነበሩ" : "Active today";
  if (days === 1) return am ? "ትናንት ንቁ ነበሩ" : "Active yesterday";
  if (days < 14) return am ? `ከ${days} ቀናት በፊት ንቁ ነበሩ` : `Active ${days} days ago`;
  return am ? "በቅርቡ ንቁ አልነበሩም" : "Not active recently";
}

/**
 * Two-sided reviews are revealed together: a review is public once the other person has also reviewed the same
 * meeting, or 14 days after it was written. This stops people writing in reply to the other's review.
 */
export const REVIEW_REVEAL_DAYS = 14;
export function isReviewPublic(review: { bookingId: string; authorId: string; createdAt: Date }, allReviewsOfBooking: { authorId: string }[], now = new Date()): boolean {
  const otherWrote = allReviewsOfBooking.some((r) => r.authorId !== review.authorId);
  return otherWrote || now.getTime() - review.createdAt.getTime() >= REVIEW_REVEAL_DAYS * 86400000;
}
