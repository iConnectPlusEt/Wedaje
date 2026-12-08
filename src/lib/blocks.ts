// Blocking: either person can block the other. From then on they don't see each other in search, can't message
// or book each other, and upcoming meetings between them are cancelled. The blocked person is never told why.
import { db } from "./db";
import { notifyBooking } from "./notify";

export class BlockError extends Error {}

/** Statuses of meetings that are still to come and get cancelled by a block. */
export const UPCOMING = ["REQUESTED", "ACCEPTED", "PAID"];

/** Everyone the user blocked or was blocked by. */
export async function blockedIds(userId: string): Promise<Set<string>> {
  const rows = await db.block.findMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] }, select: { blockerId: true, blockedId: true } });
  return new Set(rows.map((r) => (r.blockerId === userId ? r.blockedId : r.blockerId)));
}

/** True if either of the two blocked the other. */
export async function isBlockedBetween(a: string, b: string): Promise<boolean> {
  return (await db.block.count({ where: { OR: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }] } })) > 0;
}

/** Did `blocker` block `other` (not the other way round)? */
export async function iBlocked(blocker: string, other: string): Promise<boolean> {
  return (await db.block.count({ where: { blockerId: blocker, blockedId: other } })) > 0;
}

export async function blockUser(blockerId: string, otherId: string, now = new Date()): Promise<{ cancelled: number }> {
  if (blockerId === otherId) throw new BlockError("You can't block yourself.");
  const other = await db.user.findUnique({ where: { id: otherId }, select: { id: true, role: true } });
  if (!other || other.role === "ADMIN") throw new BlockError("Person not found.");
  await db.block.upsert({ where: { blockerId_blockedId: { blockerId, blockedId: otherId } }, create: { blockerId, blockedId: otherId }, update: {} });
  // Upcoming meetings between them are cancelled; the other person only hears that it was cancelled.
  const upcoming = await db.booking.findMany({
    where: { status: { in: UPCOMING }, startAt: { gt: now }, OR: [{ customerId: blockerId, companionId: otherId }, { customerId: otherId, companionId: blockerId }] },
    select: { id: true },
  });
  for (const b of upcoming) {
    await db.booking.update({ where: { id: b.id }, data: { status: "CANCELLED", cancelReason: "Cancelled" } });
    await notifyBooking(b.id, "BOOKING_CANCELLED", blockerId);
  }
  await db.auditLog.create({ data: { actorId: blockerId, action: "block", target: otherId } });
  return { cancelled: upcoming.length };
}

export async function unblockUser(blockerId: string, otherId: string) {
  await db.block.deleteMany({ where: { blockerId, blockedId: otherId } });
  await db.auditLog.create({ data: { actorId: blockerId, action: "unblock", target: otherId } });
}

/** The people this user blocked, newest first (for "Blocked people" on the profile). */
export async function listMyBlocks(userId: string) {
  const rows = await db.block.findMany({ where: { blockerId: userId }, orderBy: { createdAt: "desc" } });
  const people = await db.user.findMany({ where: { id: { in: rows.map((r) => r.blockedId) } }, select: { id: true, name: true } });
  const byId = new Map(people.map((p) => [p.id, p]));
  return rows.flatMap((r) => (byId.has(r.blockedId) ? [{ id: r.blockedId, name: byId.get(r.blockedId)!.name, at: r.createdAt }] : []));
}
