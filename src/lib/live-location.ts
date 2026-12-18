// Live location during a meeting: opt-in, only inside the meeting window, latest point only, deleted 12 h later.
import { db } from "./db";
import { bookingEnd, BookingError, loadBookingFor } from "./bookings";
import type { CurrentUser } from "./auth";

export const OPENS_BEFORE_MIN = 30;
export const CLOSES_AFTER_MIN = 15;
export const MIN_SECONDS_BETWEEN = 30;
export const KEEP_HOURS_AFTER_END = 12;
/** After an SOS, sharing stays on for an hour even if the meeting was due to end. */
export const SOS_SHARE_MINUTES = 60;

/** Pure: may a point be stored now? */
export function locationAllowed(
  b: { startAt: Date; hours: number; status: string },
  now: Date,
  opts: { lastAt?: Date | null; sosAt?: Date | null } = {},
): string | null {
  const opens = b.startAt.getTime() - OPENS_BEFORE_MIN * 60_000;
  const closes = bookingEnd(b).getTime() + CLOSES_AFTER_MIN * 60_000;
  const sosOpen = opts.sosAt && now.getTime() < opts.sosAt.getTime() + SOS_SHARE_MINUTES * 60_000;
  if (!sosOpen) {
    if (!["PAID", "ACCEPTED", "IN_PROGRESS"].includes(b.status)) return "Location sharing is only for meetings that are on.";
    if (now.getTime() < opens) return "Location sharing starts 30 minutes before the meeting.";
    if (now.getTime() > closes) return "This meeting has ended, so location sharing stopped.";
  }
  if (opts.lastAt && now.getTime() - opts.lastAt.getTime() < MIN_SECONDS_BETWEEN * 1000) return "too-soon";
  return null;
}

export const validCoord = (lat: unknown, lng: unknown) =>
  typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng) &&
  Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

export async function saveLocation(user: CurrentUser, bookingId: string, p: { lat?: unknown; lng?: unknown; accuracy?: unknown; shareWithParticipant?: unknown }, now = new Date()) {
  const b = await loadBookingFor(user, bookingId);
  if (b.customerId !== user.id && b.companionId !== user.id) throw new BookingError("Only the people in this meeting can share their location.");
  if (!validCoord(p.lat, p.lng)) throw new BookingError("That location doesn't look right.");
  const last = await db.meetingLocation.findUnique({ where: { bookingId_userId: { bookingId, userId: user.id } } });
  const sos = await db.safetyAlert.findFirst({ where: { bookingId, userId: user.id, type: "SOS" }, orderBy: { createdAt: "desc" } });
  const problem = locationAllowed(b, now, { lastAt: last?.at, sosAt: sos?.createdAt });
  if (problem === "too-soon") return last!;
  if (problem) throw new BookingError(problem);
  const accuracy = typeof p.accuracy === "number" && Number.isFinite(p.accuracy) ? Math.round(p.accuracy) : null;
  const data = { lat: p.lat as number, lng: p.lng as number, accuracy, at: now, sharingWithParticipant: p.shareWithParticipant === true };
  return db.meetingLocation.upsert({
    where: { bookingId_userId: { bookingId, userId: user.id } },
    create: { bookingId, userId: user.id, ...data },
    update: data,
  });
}

export async function stopSharing(user: CurrentUser, bookingId: string) {
  await db.meetingLocation.deleteMany({ where: { bookingId, userId: user.id } });
}

/** Deletes points for meetings that ended more than 12 hours ago (called by the regular sweep). */
export async function purgeOldLocations(now = new Date()) {
  const rows = await db.meetingLocation.findMany({ select: { id: true, bookingId: true, at: true } });
  if (!rows.length) return 0;
  const bookings = await db.booking.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.bookingId))] } }, select: { id: true, startAt: true, hours: true, endedAt: true } });
  const byId = new Map(bookings.map((b) => [b.id, b]));
  const old = rows.filter((r) => {
    const b = byId.get(r.bookingId);
    const end = b ? (b.endedAt ?? bookingEnd(b)).getTime() : 0;
    return now.getTime() > Math.max(end, r.at.getTime()) + KEEP_HOURS_AFTER_END * 3600_000;
  });
  if (old.length) await db.meetingLocation.deleteMany({ where: { id: { in: old.map((r) => r.id) } } });
  return old.length;
}
