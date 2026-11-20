// Who shows up for customers: every companion whose ID is approved, who is not banned and has not paused bookings.
// New companions get default open times (10 am - 8 pm daily), so approval alone makes them visible.
import { db } from "./db";
import { availableToday } from "./availability";
import { CATEGORY_GROUPS, ageFrom, isCategory } from "./constants";
import { isSort, matchesSearch, sortCompanions } from "./search";
import { feeSummary } from "./fees";
import { isReviewPublic, lastActiveLabel, replyLabel, responseRate, typicalReplyMinutes } from "./trust";

export type ListFilters = {
  category?: string; area?: string; language?: string; maxPrice?: number; women?: boolean; today?: boolean;
  q?: string; age?: string; sort?: string; group?: string;
};

/** Age bands for the filter, e.g. "18-25". */
export const AGE_BANDS = ["18-25", "26-35", "36-50", "51-99"] as const;

export async function listCompanions(f: ListFilters = {}, now = new Date()) {
  const users = await db.user.findMany({
    where: {
      role: "COMPANION",
      banned: false,
      verificationStatus: "APPROVED",
      ...(f.women ? { gender: "FEMALE" } : {}),
      profile: { is: { available: true, ...(f.maxPrice ? { hourlyRate: { lte: f.maxPrice } } : {}) } },
    },
    include: {
      profile: { include: { slots: true } },
      _count: { select: { gallery: { where: { status: "APPROVED" } } } },
      gallery: { where: { status: "APPROVED" }, orderBy: { createdAt: "asc" }, take: 1, select: { id: true, name: true } },
      reviewsReceived: { select: { stars: true, bookingId: true, authorId: true, createdAt: true, booking: { select: { reviews: { select: { authorId: true } } } } } },
      bookingsAsCompanion: { where: { createdAt: { gte: new Date(now.getTime() - 90 * 86400000) } }, select: { createdAt: true, respondedAt: true, status: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  const completed = await db.booking.groupBy({ by: ["companionId"], where: { status: { in: ["COMPLETED", "ENDED_EARLY"] } }, _count: true });
  const completedBy = new Map(completed.map((c) => [c.companionId, c._count]));
  // Companions more than 7 days late with their Wedaj fee are paused until they pay.
  const unpaid = await db.booking.findMany({
    where: { companionId: { in: users.map((u) => u.id) }, status: { in: ["COMPLETED", "ENDED_EARLY"] }, wedajFee: { gt: 0 }, feePaidAt: null },
    select: { companionId: true, wedajFee: true, status: true, feePaidAt: true, endedAt: true, startAt: true, hours: true },
  });
  const paused = new Set(users.map((u) => u.id).filter((id) => feeSummary(unpaid.filter((b) => b.companionId === id), now).overdue));

  const [ageMin, ageMax] = (AGE_BANDS as readonly string[]).includes(f.age ?? "") ? f.age!.split("-").map(Number) : [0, 999];
  const list = users
    .filter((u) => {
      if (paused.has(u.id)) return false;
      const p = u.profile!;
      if (f.category && isCategory(f.category) && !p.categories.split(",").includes(f.category)) return false;
      const group = CATEGORY_GROUPS.find((g) => g.key === f.group);
      if (group && !p.categories.split(",").some((c) => (group.items as string[]).includes(c))) return false;
      if (f.area && !p.areas.split(",").includes(f.area)) return false;
      if (f.language && !p.languages.split(",").includes(f.language)) return false;
      if (f.today && !availableToday(p.slots, now)) return false;
      if (f.age) {
        const age = ageFrom(p.birthYear, now);
        if (age == null || age < ageMin || age > ageMax) return false;
      }
      return true;
    })
    .map((u) => {
      const stars = u.reviewsReceived.filter((r) => isReviewPublic(r, r.booking.reviews, now)).map((r) => r.stars);
      const rate = responseRate(u.bookingsAsCompanion);
      return {
        user: u,
        profile: u.profile!,
        reviewCount: stars.length,
        rating: stars.length ? stars.reduce((a, b) => a + b, 0) / stars.length : null,
        completed: completedBy.get(u.id) ?? 0,
        responseRate: rate,
        reply: replyLabel(typicalReplyMinutes(u.bookingsAsCompanion)),
        active: lastActiveLabel(u.lastActiveAt, now),
        today: availableToday(u.profile!.slots, now),
        age: ageFrom(u.profile!.birthYear, now),
        photos: u._count.gallery + (u.photo ? 1 : 0),
      };
    })
    .filter((c) => matchesSearch(c, f.q));
  return sortCompanions(list, isSort(f.sort) ? f.sort : "recommended");
}

export type ListedCompanion = Awaited<ReturnType<typeof listCompanions>>[number];
