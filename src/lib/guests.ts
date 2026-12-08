// Server side of guest bookings: the guest has no account; their link (a long random token) lets them see the
// meeting, check in, and raise SOS or "I need to leave". They act as the customer side of the booking.
import { randomBytes } from "node:crypto";
import { db } from "./db";
import { BookingError, checkIn, raiseAlert } from "./bookings";
import { notifyUser } from "./notify";
import { guestLinkOpen } from "./guest-rules";

export const newGuestToken = () => randomBytes(24).toString("base64url");

const TOKEN = /^[A-Za-z0-9_-]{32}$/;

/** The booking behind a guest link, or null (wrong token, or the link has closed). */
export async function guestBooking(token: string, now = new Date()) {
  if (!TOKEN.test(token)) return null;
  const b = await db.booking.findUnique({
    where: { guestToken: token },
    include: { customer: true, companion: { include: { profile: true } }, venue: true },
  });
  if (!b || !b.guestName || !guestLinkOpen(b, now)) return null;
  return b;
}

async function payer(token: string, now: Date) {
  const b = await guestBooking(token, now);
  if (!b) throw new BookingError("This guest link isn't valid any more.");
  const customer = await db.user.findUnique({ where: { id: b.customerId }, include: { profile: true } });
  if (!customer) throw new BookingError("This guest link isn't valid any more.");
  return { b, customer };
}

export async function guestCheckIn(token: string, proof: { code?: string; lat?: number; lng?: number }, now = new Date()) {
  const { b, customer } = await payer(token, now);
  const before = b.customerCheckinAt;
  await checkIn(customer, b.id, proof, now);
  if (!before) await notifyUser(b.customerId, { kind: "GUEST_CHECKED_IN", bookingId: b.id, guest: b.guestName!, place: b.venue.name });
  return b.id;
}

export async function guestAlert(token: string, type: "SOS" | "LEAVE", lat?: number, lng?: number, now = new Date()) {
  const { b, customer } = await payer(token, now);
  if (b.status !== "PAID" && b.status !== "IN_PROGRESS") throw new BookingError("This meeting isn't on now.");
  return raiseAlert(customer, b.id, type, lat, lng, now, true);
}

/** Guests never signed up, so their phone number is kept only 30 days after the meeting (for safety follow-up). */
export async function purgeGuestPhones(now = new Date()) {
  const r = await db.booking.updateMany({
    where: { guestPhone: { not: null }, startAt: { lt: new Date(now.getTime() - 31 * 86_400_000) } },
    data: { guestPhone: null },
  });
  return r.count;
}
