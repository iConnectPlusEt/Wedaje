// Who shows up for customers: every companion whose ID is approved, who is not banned, has not paused bookings,
// Complete profiles (approved photo and a real bio, see profile-quality.ts) come first.
// New companions get default open times (10 am - 8 pm daily), so approval alone makes them visible.
import { db } from "./db";
import { availableToday } from "./availability";
import { CATEGORY_GROUPS, ageFrom, ageOn, isCategory } from "./constants";
import { isSort, matchesSearch, sortCompanions } from "./search";
import { feeSummary } from "./fees";
import { blockedIds } from "./blocks";
import { profileReady } from "./profile-quality";
import { isReviewPublic, lastActiveLabel, replyLabel, responseRate, typicalReplyMinutes } from "./trust";

export type ListFilters = {
  category?: string; area?: string; language?: string; maxPrice?: number; women?: boolean; today?: boolean;
  q?: string; age?: string; sort?: string; group?: string;
  /** The person looking: anyone they blocked, or who blocked them, is left out. */
  viewerId?: string;
};

/** Age bands for the filter, e.g. "18-25". */
export const AGE_BANDS = ["18-25", "26-35", "36-50", "51-99"] as const;

export async function listCompanions(f: ListFilters = {}, now = new Date()) {
  const group = CATEGORY_GROUPS.find((g) => g.key === f.group);
  const users = await db.user.findMany({
    where: {
      role: "COMPANION",
      banned: false,
      verificationStatus: "APPROVED",
      ...(f.women ? { gender: "FEMALE" } : {}),
      profile: { is: {
        available: true,
        ...(f.maxPrice ? { hourlyRate: { lte: f.maxPrice } } : {}),
        ...(f.category && isCategory(f.category) ? { categories: { contains: f.category } } : {}),
        ...(f.area ? { areas: { contains: f.area } } : {}),
        ...(f.language ? { languages: { contains: f.language } } : {}),
        ...(group ? { OR: group.items.map((category) => ({ categories: { contains: category } })) } : {}),
      } },
    },
    select: {
      id: true, name: true, role: true, createdAt: true, birthDate: true, photo: true, lastActiveAt: true,
      profile: { include: { slots: true } },
      _count: { select: { gallery: { where: { status: "APPROVED" } } } },
      gallery: { where: { status: "APPROVED" }, orderBy: { createdAt: "asc" }, take: 1, select: { id: true, name: true } },
      reviewsReceived: { select: { stars: true, bookingId: true, authorId: true, createdAt: true, booking: { select: { reviews: { select: { authorId: true } } } } } },
      bookingsAsCompanion: { where: { createdAt: { gte: new Date(now.getTime() - 90 * 86400000) } }, select: { createdAt: true, respondedAt: true, status: true } },
    },
    orderBy: { createdAt: "asc" },
  });
  const candidateIds = users.map((u) => u.id);
  const completed = candidateIds.length ? await db.booking.groupBy({ by: ["companionId"], where: { companionId: { in: candidateIds }, status: { in: ["COMPLETED", "ENDED_EARLY"] } }, _count: true }) : [];
  const completedBy = new Map(completed.map((c) => [c.companionId, c._count]));
  // Companions more than 7 days late with their Wedaj fee are paused until they pay.
  const unpaid = candidateIds.length ? await db.booking.findMany({
    where: { companionId: { in: candidateIds }, status: { in: ["COMPLETED", "ENDED_EARLY"] }, wedajFee: { gt: 0 }, feePaidAt: null },
    select: { companionId: true, wedajFee: true, status: true, feePaidAt: true, endedAt: true, startAt: true, hours: true },
  }) : [];
  const unpaidByCompanion = new Map<string, typeof unpaid>();
  for (const booking of unpaid) {
    const rows = unpaidByCompanion.get(booking.companionId);
    if (rows) rows.push(booking);
    else unpaidByCompanion.set(booking.companionId, [booking]);
  }
  const hidden = f.viewerId ? await blockedIds(f.viewerId) : new Set<string>();
  const paused = new Set(candidateIds.filter((id) => feeSummary(unpaidByCompanion.get(id) ?? [], now).overdue));

  const [ageMin, ageMax] = (AGE_BANDS as readonly string[]).includes(f.age ?? "") ? f.age!.split("-").map(Number) : [0, 999];
  const list = users
    .filter((u) => {
      if (paused.has(u.id) || hidden.has(u.id)) return false;
      const p = u.profile!;
      if (f.category && isCategory(f.category) && !p.categories.split(",").includes(f.category)) return false;
      if (group && !p.categories.split(",").some((c) => (group.items as string[]).includes(c))) return false;
      if (f.area && !p.areas.split(",").includes(f.area)) return false;
      if (f.language && !p.languages.split(",").includes(f.language)) return false;
      if (f.today && !(p.slotsSetAt && availableToday(p.slots, now))) return false;
      if (f.age) {
        const age = u.birthDate ? ageOn(u.birthDate, now) : ageFrom(p.birthYear, now);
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
        // "Free today" only when the companion set their own times, not the automatic defaults.
        today: !!u.profile!.slotsSetAt && availableToday(u.profile!.slots, now),
        age: u.birthDate ? ageOn(u.birthDate, now) : ageFrom(u.profile!.birthYear, now),
        photos: u._count.gallery + (u.photo ? 1 : 0),
        // Complete profiles (approved photo and a real bio) are shown first; everyone ID-approved is listed.
        ready: profileReady({ bio: u.profile!.bio, hasApprovedPhoto: !!u.photo || u._count.gallery > 0 }, true),
      };
    })
    .filter((c) => matchesSearch(c, f.q));
  const sorted = sortCompanions(list, isSort(f.sort) ? f.sort : "recommended");
  return isSort(f.sort) && f.sort !== "recommended" ? sorted : [...sorted.filter((c) => c.ready), ...sorted.filter((c) => !c.ready)];
}

export type ListedCompanion = Awaited<ReturnType<typeof listCompanions>>[number];
