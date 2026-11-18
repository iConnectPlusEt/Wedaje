// Who shows up in search: verified, not banned, taking bookings, with open times confirmed in the last 14 days.
// Stale profiles are the most common complaint about friend-rental sites, so they are hidden, not shown greyed out.
import { db } from "./db";
import { availableToday, isAvailabilityFresh } from "./availability";
import { isCategory } from "./constants";
import { isReviewPublic, lastActiveLabel, replyLabel, responseRate, typicalReplyMinutes } from "./trust";

export type ListFilters = { category?: string; area?: string; language?: string; maxPrice?: number; women?: boolean; today?: boolean };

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
      reviewsReceived: { select: { stars: true, bookingId: true, authorId: true, createdAt: true, booking: { select: { reviews: { select: { authorId: true } } } } } },
      bookingsAsCompanion: { where: { createdAt: { gte: new Date(now.getTime() - 90 * 86400000) } }, select: { createdAt: true, respondedAt: true, status: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  const completed = await db.booking.groupBy({ by: ["companionId"], where: { status: { in: ["COMPLETED", "ENDED_EARLY"] } }, _count: true });
  const completedBy = new Map(completed.map((c) => [c.companionId, c._count]));

  return users
    .filter((u) => {
      const p = u.profile!;
      if (!p.slots.length || !isAvailabilityFresh(p.availabilityConfirmedAt, now)) return false;
      if (f.category && isCategory(f.category) && !p.categories.split(",").includes(f.category)) return false;
      if (f.area && !p.areas.split(",").includes(f.area)) return false;
      if (f.language && !p.languages.split(",").includes(f.language)) return false;
      if (f.today && !availableToday(p.slots, now)) return false;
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
      };
    });
}

export type ListedCompanion = Awaited<ReturnType<typeof listCompanions>>[number];
