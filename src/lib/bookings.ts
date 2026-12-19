import { isAdmin } from "./admin-access";
// Booking workflow on top of the database. Every function checks who is acting.
import { db } from "./db";
import { requestExpiry, validateBooking } from "./booking-rules";
import { priceBooking, priceFor } from "./pricing";
import { nextEscrowStatus, type EscrowStatus, type EscrowEvent } from "./escrow";
import { addHours } from "./time";
import { purgeOldLocations } from "./live-location";
import { MISSED_CHECKIN_GRACE_MINUTES, REPORT_CATEGORIES } from "./constants";
import { paymentsMode } from "./config";
import { checkinProblem } from "./geo";
import { feeFor, feeSummary, meetingEnd, meetingStart, meetingDurationMs, companionFeeForTime, hasBothCheckins, shouldAutoComplete, canReportNotHappened } from "./fees";
import type { CurrentUser } from "./auth";
import { notifyBooking, notifySafetyAlert } from "./notify";
import { isBlockedBetween } from "./blocks";
import { randomBytes } from "node:crypto";

export class BookingError extends Error {}

export async function loadBookingFor(user: CurrentUser, bookingId: string) {
  const booking = await db.booking.findUnique({
    where: { id: bookingId },
    include: {
      customer: true,
      companion: { include: { profile: true } },
      venue: true,
      payment: true,
      reviews: true,
      reports: { orderBy: { createdAt: "desc" } },
      alerts: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!booking) throw new BookingError("Booking not found.");
  const isParty = booking.customerId === user.id || booking.companionId === user.id;
  if (!isParty && !isAdmin(user)) throw new BookingError("Booking not found.");
  return booking;
}

export type LoadedBooking = Awaited<ReturnType<typeof loadBookingFor>>;

export function bookingEnd(b: { startAt: Date; hours: number }) {
  return addHours(b.startAt, b.hours);
}

/** Bookings that need the signed-in member to respond: incoming requests or a suggested time. */
export async function bookingActionCount(userId: string, now = new Date()) {
  const liveExpiry = [{ expiresAt: null }, { expiresAt: { gt: now } }];
  return db.booking.count({
    where: {
      OR: [
        { companionId: userId, status: "REQUESTED", proposedStartAt: null, OR: liveExpiry },
        { customerId: userId, status: "REQUESTED", proposedStartAt: { not: null }, OR: liveExpiry },
      ],
    },
  });
}

export async function latestBookingAction(userId: string, now = new Date()) {
  const liveExpiry = [{ expiresAt: null }, { expiresAt: { gt: now } }];
  const booking = await db.booking.findFirst({
    where: {
      OR: [
        { companionId: userId, status: "REQUESTED", proposedStartAt: null, OR: liveExpiry },
        { customerId: userId, status: "REQUESTED", proposedStartAt: { not: null }, OR: liveExpiry },
      ],
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, customerId: true, customer: { select: { name: true } }, companion: { select: { name: true } } },
  });
  if (!booking) return null;
  return { id: booking.id, from: booking.customerId === userId ? booking.companion.name : booking.customer.name };
}

export function halfwayTime(b: { startAt: Date; hours: number }) {
  const start = meetingStart(b).getTime();
  const end = meetingEnd(b).getTime();
  return new Date(start + Math.max(0, end - start) / 2);
}

export async function requestBooking(
  user: CurrentUser,
  input: { companionId: string; venueId: string; category: string; startAt: Date; hours: number; note?: string; guest?: { guestName: string; guestPhone: string } },
  now = new Date(),
) {
  await expireStaleRequests(now);
  const companion = await db.user.findUnique({ where: { id: input.companionId }, include: { profile: { include: { slots: true } } } });
  if (!companion) throw new BookingError("Local friend not found.");
  if (await isBlockedBetween(user.id, companion.id)) throw new BookingError("This local friend isn't available.");
  if (companion.profile?.pauseRepeat && (await db.booking.count({ where: { customerId: user.id, companionId: companion.id } })) > 0) {
    throw new BookingError("This local friend isn't taking repeat bookings right now.");
  }
  const open = await db.booking.count({ where: { customerId: user.id, companionId: companion.id, status: "REQUESTED" } });
  if (open > 0) throw new BookingError("You already have a request waiting for this local friend.");
  const venue = await db.venue.findUnique({ where: { id: input.venueId } });
  const price = priceBooking(priceFor(companion.profile!, input.category), input.hours);
  let created;
  try {
    // Read the companion's active bookings and create this request in one
    // serializable transaction. Concurrent requests for the same time then
    // conflict instead of both passing a stale availability check.
    created = await db.$transaction(async (tx) => {
      const companionBookings = await tx.booking.findMany({
        where: { companionId: companion.id },
        select: { startAt: true, hours: true, status: true },
      });
      const errors = validateBooking({
        customer: user,
        companion,
        venue,
        category: input.category,
        startAt: input.startAt,
        hours: input.hours,
        now,
        companionBookings,
      });
      if (errors.length) throw new BookingError(errors.join(" "));
      return tx.booking.create({
        data: {
          customerId: user.id,
          companionId: companion.id,
          venueId: venue!.id,
          category: input.category,
          startAt: input.startAt,
          hours: input.hours,
          note: input.note?.slice(0, 500) || null,
          ...(input.guest ? { guestName: input.guest.guestName, guestPhone: input.guest.guestPhone, guestToken: randomBytes(24).toString("base64url") } : {}),
          expiresAt: requestExpiry(now, input.startAt),
          companionFee: price.companionFee,
          serviceFee: price.serviceFee,
          transportFee: price.transportFee,
          total: price.total,
          // Paid in person (pilot): the companion owes Wedaj 10%. With online payments the commission is taken automatically.
          wedajFee: paymentsMode() === "off" ? feeFor(price.companionFee) : 0,
        },
      });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof BookingError) throw error;
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2034") {
      throw new BookingError("The local friend's schedule just changed. Refresh and choose another time.");
    }
    throw error;
  }
  await notifyBooking(created.id, "BOOKING_REQUEST", user.id);
  return created;
}

/** A companion's Wedaj fees: what they owe and whether they are paused for not paying. */
export async function companionFees(companionId: string, now = new Date()) {
  const rows = await db.booking.findMany({
    where: { companionId, status: { in: ["COMPLETED", "ENDED_EARLY"] }, wedajFee: { gt: 0 }, feePaidAt: null },
    select: { wedajFee: true, status: true, feePaidAt: true, endedAt: true, startAt: true, hours: true },
  });
  return feeSummary(rows, now);
}

function confirmedStatus() {
  // When Wedaj does not collect money online, an accepted booking is confirmed straight away (nothing to pay in the app).
  return paymentsMode() === "off" ? "PAID" : "ACCEPTED";
}

export async function respondToBooking(user: CurrentUser, bookingId: string, accept: boolean, now = new Date()) {
  await expireStaleRequests(now);
  const b = await loadBookingFor(user, bookingId);
  if (b.companionId !== user.id) throw new BookingError("Only the local friend can respond.");
  if (b.status === "EXPIRED") throw new BookingError("This request expired before it was answered.");
  if (b.status !== "REQUESTED" || b.proposedStartAt) throw new BookingError("This request was already answered.");
  if (accept && (await companionFees(user.id, now)).overdue) {
    throw new BookingError("Please pay your Wedaj fee first (see your dashboard). You can accept requests again as soon as it is confirmed.");
  }
  const updated = await db.booking.updateMany({
    where: { id: b.id, status: "REQUESTED", proposedStartAt: null },
    data: { status: accept ? confirmedStatus() : "DECLINED", respondedAt: now },
  });
  if (!updated.count) throw new BookingError("This request was already answered. Refresh to see its current status.");
  await notifyBooking(b.id, accept ? "BOOKING_ACCEPTED" : "BOOKING_DECLINED", user.id);
}

/** The companion suggests another start time; the request waits for the customer's answer. */
export async function suggestTime(user: CurrentUser, bookingId: string, startAt: Date, now = new Date()) {
  await expireStaleRequests(now);
  const b = await loadBookingFor(user, bookingId);
  if (b.companionId !== user.id) throw new BookingError("Only the local friend can suggest a time.");
  if (b.status !== "REQUESTED") throw new BookingError("This request can't be changed now.");
  const companion = await db.user.findUniqueOrThrow({ where: { id: b.companionId }, include: { profile: { include: { slots: true } } } });
  const errors = validateBooking({
    customer: b.customer, companion, venue: b.venue, category: b.category, startAt, hours: b.hours, now,
    companionBookings: (await db.booking.findMany({ where: { companionId: b.companionId, id: { not: b.id } }, select: { startAt: true, hours: true, status: true } })),
  }).filter((e) => e !== "Verify your ID before booking.");
  if (errors.length) throw new BookingError(errors.join(" "));
  await db.booking.update({ where: { id: b.id }, data: { proposedStartAt: startAt, respondedAt: now, expiresAt: requestExpiry(now, startAt) } });
  await notifyBooking(b.id, "TIME_SUGGESTED", user.id);
}

/** The customer accepts or turns down the companion's suggested time. */
export async function answerSuggestion(user: CurrentUser, bookingId: string, accept: boolean, now = new Date()) {
  await expireStaleRequests(now);
  const b = await loadBookingFor(user, bookingId);
  if (b.customerId !== user.id) throw new BookingError("Only the customer can answer.");
  if (b.status !== "REQUESTED" || !b.proposedStartAt) throw new BookingError("There is no suggested time to answer.");
  if (accept) {
    await db.booking.update({ where: { id: b.id }, data: { startAt: b.proposedStartAt, proposedStartAt: null, status: confirmedStatus() } });
  } else {
    await db.booking.update({ where: { id: b.id }, data: { status: "CANCELLED", cancelReason: "The suggested time didn't suit the customer.", endedById: user.id } });
  }
  await notifyBooking(b.id, accept ? "BOOKING_ACCEPTED" : "BOOKING_CANCELLED", user.id);
}

/** Requests nobody answered in time expire, so nobody waits forever (Booking Commitment). Safe to call often. */
export async function expireStaleRequests(now = new Date()) {
  await db.booking.updateMany({ where: { status: "REQUESTED", expiresAt: { lt: now } }, data: { status: "EXPIRED" } });
}

async function moveEscrow(paymentId: string, current: string, event: EscrowEvent) {
  const status = nextEscrowStatus(current as EscrowStatus, event);
  await db.payment.update({ where: { id: paymentId }, data: { status } });
  return status;
}

export async function cancelBooking(user: CurrentUser, bookingId: string, now = new Date(), reason?: string) {
  const b = await loadBookingFor(user, bookingId);
  if (b.customerId !== user.id && b.companionId !== user.id) throw new BookingError("Only the people in this booking can cancel it.");
  if (b.status === "REQUESTED" || b.status === "ACCEPTED") {
    if (b.payment?.provider === "CBE" && b.payment.status === "PENDING") {
      await db.payment.update({ where: { id: b.payment.id }, data: { status: "FROZEN" } });
    }
    await db.booking.update({ where: { id: b.id }, data: { status: "CANCELLED", endedById: user.id, cancelReason: reason?.slice(0, 200) || null } });
    await notifyBooking(b.id, "BOOKING_CANCELLED", user.id);
    return;
  }
  if (b.status === "PAID") {
    if (now >= b.startAt) throw new BookingError("The meeting has started. Use Leave now or report a no-show instead.");
    if (b.payment?.status === "HELD") await moveEscrow(b.payment.id, b.payment.status, b.payment.provider === "CBE" ? "REPORT_FILED" : "CANCELLED_BEFORE_START");
    await db.booking.update({ where: { id: b.id }, data: { status: "CANCELLED", endedById: user.id, cancelReason: reason?.slice(0, 200) || null } });
    await notifyBooking(b.id, "BOOKING_CANCELLED", user.id);
    return;
  }
  throw new BookingError("This booking can't be cancelled now.");
}

/** Marks a booking paid once the money is held. Used by the mock and by the Chapa return page. */
export async function markPaid(bookingId: string, provider: "MOCK" | "CHAPA", ref: string) {
  const b = await db.booking.findUniqueOrThrow({ where: { id: bookingId }, include: { companion: { include: { profile: true } } } });
  if (b.status !== "ACCEPTED") return;
  const price = priceBooking(priceFor(b.companion.profile!, b.category), b.hours);
  await db.$transaction([
    db.payment.upsert({
      where: { bookingId: b.id },
      create: { bookingId: b.id, amount: b.total, platformFee: price.platformFee, payout: price.payout, provider, providerRef: ref, status: "HELD" },
      update: { status: "HELD", providerRef: ref },
    }),
    db.booking.update({ where: { id: b.id }, data: { status: "PAID" } }),
  ]);
}

/** Customer submits a CBE transfer reference; an admin must verify it before the booking is paid. */
export async function submitCbeTransfer(user: CurrentUser, bookingId: string, reference: string) {
  const b = await loadBookingFor(user, bookingId);
  if (b.customerId !== user.id) throw new BookingError("Only the customer can submit this transfer.");
  if (b.status !== "ACCEPTED") throw new BookingError("This booking is not waiting for payment.");
  const ref = reference.trim().slice(0, 100);
  if (ref.length < 4) throw new BookingError("Enter the CBE transaction reference from your receipt.");
  await db.payment.upsert({
    where: { bookingId: b.id },
    create: { bookingId: b.id, amount: b.total, platformFee: b.serviceFee + b.transportFee, payout: b.companionFee, provider: "CBE", providerRef: ref, status: "PENDING" },
    update: { provider: "CBE", providerRef: ref, status: "PENDING" },
  });
}

export async function requestPayout(user: CurrentUser, bookingId: string, accountName?: string, accountNumber?: string) {
  const b = await loadBookingFor(user, bookingId);
  if (b.companionId !== user.id) throw new BookingError("Only the companion can request this payout.");
  if (b.status !== "COMPLETED" && b.status !== "ENDED_EARLY") throw new BookingError("You can request payout after the meeting ends.");
  if (!b.payment || !["HELD", "FROZEN"].includes(b.payment.status)) throw new BookingError("This payment is not ready for withdrawal. Contact Wedaj support.");
  if (b.payment.provider === "CBE" && b.payment.status === "FROZEN") {
    const openReports = await db.report.count({ where: { bookingId: b.id, status: { not: "RESOLVED" } } });
    if (openReports) throw new BookingError("Wedaj needs to resolve the open report before payout can be requested.");
  }
  const beneficiaryName = accountName?.trim().slice(0, 100) ?? "";
  const beneficiaryNumber = accountNumber?.replace(/\s+/g, "").slice(0, 30) ?? "";
  if (b.payment.provider === "CBE" && (beneficiaryName.length < 3 || !/^\d{8,30}$/.test(beneficiaryNumber))) {
    throw new BookingError("Enter the CBE account holder name and account number for your payout.");
  }
  await db.payment.update({ where: { id: b.payment.id }, data: { payoutRequestedAt: b.payment.payoutRequestedAt ?? new Date(), ...(b.payment.provider === "CBE" ? { payoutAccountName: beneficiaryName, payoutAccountNumber: beneficiaryNumber } : {}) } });
}

export async function confirmCbeTransfer(bookingId: string) {
  const payment = await db.payment.findUniqueOrThrow({ where: { bookingId }, include: { booking: true } });
  if (payment.provider !== "CBE" || payment.status !== "PENDING" || payment.booking.status !== "ACCEPTED") throw new BookingError("This CBE transfer is not awaiting confirmation.");
  await db.$transaction([
    db.payment.update({ where: { id: payment.id }, data: { status: "HELD" } }),
    db.booking.update({ where: { id: bookingId }, data: { status: "PAID" } }),
  ]);
}

export async function checkIn(user: CurrentUser, bookingId: string, proof: string | { code?: string; lat?: number; lng?: number }, now = new Date()) {
  const b = await loadBookingFor(user, bookingId);
  const isCustomer = b.customerId === user.id;
  const isCompanion = b.companionId === user.id;
  if (!isCustomer && !isCompanion) throw new BookingError("Only the people in this booking can check in.");
  if (b.status !== "PAID" && b.status !== "IN_PROGRESS") throw new BookingError("Check-in opens once the booking is paid.");
  const problem = checkinProblem(b.venue, typeof proof === "string" ? { code: proof } : proof);
  if (problem) throw new BookingError(problem);
  const opens = addHours(b.startAt, -0.5);
  if (now < opens) throw new BookingError("Check-in opens 30 minutes before the start time.");
  const endAt = meetingEnd(b);
  if (now >= endAt) throw new BookingError("This booking's time has passed.");
  const previousCheckin = isCustomer ? b.customerCheckinAt : b.companionCheckinAt;
  if (previousCheckin) throw new BookingError("You're already checked in.");
  const data = isCustomer ? { customerCheckinAt: b.customerCheckinAt ?? now } : { companionCheckinAt: b.companionCheckinAt ?? now };
  const updated = await db.booking.updateMany({
    where: { id: b.id, status: b.status, [isCustomer ? "customerCheckinAt" : "companionCheckinAt"]: null },
    data,
  });
  if (!updated.count) throw new BookingError("This booking has already changed. Refresh and check its status.");
  // Re-read after the atomic check-in so simultaneous arrivals can't overwrite each other's status update.
  const checked = await db.booking.findUniqueOrThrow({ where: { id: b.id }, select: { status: true, customerCheckinAt: true, companionCheckinAt: true } });
  if (checked.status === "PAID" && checked.customerCheckinAt && checked.companionCheckinAt) {
    await db.booking.updateMany({ where: { id: b.id, status: "PAID", customerCheckinAt: { not: null }, companionCheckinAt: { not: null } }, data: { status: "IN_PROGRESS" } });
  }
}

export async function safetyOk(user: CurrentUser, bookingId: string, now = new Date()) {
  const b = await loadBookingFor(user, bookingId);
  if (b.companionId !== user.id && b.customerId !== user.id) throw new BookingError("Not your booking.");
  await db.booking.update({ where: { id: b.id }, data: { safetyCheckinAt: now } });
}

/** SOS (urgent) or LEAVE (quiet "I need to leave"). The location also becomes the person's live point. */
export async function raiseAlert(user: CurrentUser, bookingId: string, type: "SOS" | "LEAVE", lat?: number, lng?: number, now = new Date(), byGuest = false) {
  const b = await loadBookingFor(user, bookingId);
  if (b.companionId !== user.id && b.customerId !== user.id) throw new BookingError("Not your booking.");
  const ok = typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  if (ok) {
    await db.meetingLocation.upsert({
      where: { bookingId_userId: { bookingId: b.id, userId: user.id } },
      create: { bookingId: b.id, userId: user.id, lat: lat!, lng: lng!, at: now, sharingWithParticipant: false },
      update: { lat: lat!, lng: lng!, at: now, sharingWithParticipant: false },
    });
  }
  const alert = await db.safetyAlert.create({ data: { bookingId: b.id, userId: user.id, type, lat: ok ? lat : null, lng: ok ? lng : null, byGuest } });
  // The safety team is told straight away (Telegram and phone). "I need to leave" is never sent to the other person.
  await notifySafetyAlert(alert.id);
  return alert;
}

export const raiseSos = (user: CurrentUser, bookingId: string, lat?: number, lng?: number) => raiseAlert(user, bookingId, "SOS", lat, lng);

export async function endMeeting(user: CurrentUser, bookingId: string, now = new Date()) {
  const b = await loadBookingFor(user, bookingId);
  if (b.companionId !== user.id && b.customerId !== user.id) throw new BookingError("Not your booking.");
  if (b.status !== "IN_PROGRESS") throw new BookingError("Both people need to check in before the meeting can end.");
  const endedEarly = now < meetingEnd(b);
  const data = {
    status: endedEarly ? "ENDED_EARLY" : "COMPLETED",
    endedAt: now,
    endedById: user.id,
    // In the current in-person pilot, charge only for the time counted by the meeting clock.
    // Online payments remain at their captured booking amount because provider refunds are separate.
    ...(!b.payment ? (() => {
      const companionFee = companionFeeForTime(b.companionFee, b.hours, meetingDurationMs(b, now));
      return { companionFee, wedajFee: feeFor(companionFee), total: companionFee + b.serviceFee + b.transportFee };
    })() : {}),
  };
  const ended = await db.booking.updateMany({ where: { id: b.id, status: "IN_PROGRESS", endedAt: null }, data });
  if (!ended.count) throw new BookingError("This meeting has already ended.");
  if (b.payment && b.payment.provider !== "CBE") await moveEscrow(b.payment.id, b.payment.status, "MEETING_FINISHED");
}

export type PrivateAnswers = { onTime?: boolean; paidAsAgreed?: boolean; feltSafe?: boolean };

export async function reviewBooking(user: CurrentUser, bookingId: string, stars: number, comment?: string, answers: PrivateAnswers = {}) {
  const b = await loadBookingFor(user, bookingId);
  if (b.companionId !== user.id && b.customerId !== user.id) throw new BookingError("Not your booking.");
  if (b.status !== "COMPLETED" && b.status !== "ENDED_EARLY") throw new BookingError("You can rate once the meeting has ended.");
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new BookingError("Choose 1 to 5 stars.");
  if (b.reviews.some((r) => r.authorId === user.id)) throw new BookingError("You already rated this meeting.");
  const targetId = b.customerId === user.id ? b.companionId : b.customerId;
  await db.review.create({
    data: { bookingId: b.id, authorId: user.id, targetId, stars, comment: comment?.slice(0, 500) || null, onTime: answers.onTime, paidAsAgreed: answers.paidAsAgreed, feltSafe: answers.feltSafe },
  });
}

export async function reportBooking(user: CurrentUser, bookingId: string, category: string, description: string) {
  const b = await loadBookingFor(user, bookingId);
  if (b.companionId !== user.id && b.customerId !== user.id) throw new BookingError("Not your booking.");
  if (!(REPORT_CATEGORIES as readonly string[]).includes(category)) throw new BookingError("Choose what happened.");
  if (description.trim().length < 5) throw new BookingError("Tell us a little about what happened.");
  await db.report.create({ data: { bookingId: b.id, reporterId: user.id, category, description: description.slice(0, 2000) } });
  if (b.payment) await moveEscrow(b.payment.id, b.payment.status, "REPORT_FILED");
}

/** Creates an alert when a companion misses the halfway safety check-in. Safe to call often. */
export async function sweepMissedCheckins(now = new Date()) {
  const failures: string[] = [];
  const run = async (name: string, task: () => Promise<unknown>) => {
    try { await task(); }
    catch (error) { failures.push(name); console.error(`[cron] ${name} failed`, error); }
  };
  await run("expire-requests", () => expireStaleRequests(now));
  await run("purge-locations", () => purgeOldLocations(now));
  await run("complete-meetings", () => autoCompleteMeetings(now));
  await run("missed-checkins", async () => {
    const live = await db.booking.findMany({
      where: { status: "IN_PROGRESS", safetyCheckinAt: null },
      include: { alerts: { where: { type: "MISSED_CHECKIN" } } },
    });
    for (const b of live) {
      const due = new Date(halfwayTime(b).getTime() + MISSED_CHECKIN_GRACE_MINUTES * 60_000);
      if (now > due && b.alerts.length === 0) {
        const alert = await db.safetyAlert.create({ data: { bookingId: b.id, userId: b.companionId, type: "MISSED_CHECKIN" } });
        await notifySafetyAlert(alert.id);
      }
    }
  });
  if (failures.length) throw new Error(`Safety sweep had failed stages: ${failures.join(", ")}`);
}

/** Meetings with two check-ins auto-complete after 12 hours. Unstarted no-shows are cancelled without a fee. */
export async function autoCompleteMeetings(now = new Date()) {
  const open = await db.booking.findMany({
    where: { status: { in: ["PAID", "IN_PROGRESS"] }, startAt: { lt: now } },
    include: { payment: true },
  });
  for (const b of open.filter((x) => shouldAutoComplete(x, now))) {
    const endedAt = meetingEnd(b);
    const data = {
      status: "COMPLETED",
      endedAt,
      ...(!b.payment ? (() => {
        const companionFee = companionFeeForTime(b.companionFee, b.hours, meetingDurationMs(b, endedAt));
        return { companionFee, wedajFee: feeFor(companionFee), total: companionFee + b.serviceFee + b.transportFee };
      })() : {}),
    };
    const completed = await db.booking.updateMany({ where: { id: b.id, status: b.status, endedAt: null }, data });
    if (completed.count && b.payment?.status === "HELD" && b.payment.provider !== "CBE") await moveEscrow(b.payment.id, b.payment.status, "MEETING_FINISHED");
  }

  for (const b of open.filter((x) => x.status === "PAID" && !hasBothCheckins(x) && now.getTime() > bookingEnd(x).getTime() + 12 * 3_600_000)) {
    const cancelled = await db.booking.updateMany({
      where: { id: b.id, status: "PAID", endedAt: null, customerCheckinAt: b.customerCheckinAt, companionCheckinAt: b.companionCheckinAt },
      data: { status: "CANCELLED", endedAt: now, cancelReason: "No meeting check-in was completed." },
    });
    if (cancelled.count && b.payment?.status === "HELD") await moveEscrow(b.payment.id, b.payment.status, b.payment.provider === "CBE" ? "REPORT_FILED" : "CANCELLED_BEFORE_START");
  }
}

/** Either person says the meeting didn't happen (no-show, cancelled on the day). No fee is owed; the safety team can see why. */
export async function reportNotHappened(user: CurrentUser, bookingId: string, reason: string, now = new Date()) {
  const b = await loadBookingFor(user, bookingId);
  if (b.customerId !== user.id && b.companionId !== user.id) throw new BookingError("Not your booking.");
  if (!canReportNotHappened(b, now)) throw new BookingError("This can be reported from the start time until 12 hours after the meeting.");
  if (b.payment?.status === "HELD") await moveEscrow(b.payment.id, b.payment.status, "REPORT_FILED");
  else if (b.payment?.provider === "CBE" && b.payment.status === "PENDING") await db.payment.update({ where: { id: b.payment.id }, data: { status: "FROZEN" } });
  await db.booking.update({
    where: { id: b.id },
    data: { status: "CANCELLED", endedAt: now, endedById: user.id, cancelReason: `Didn't happen: ${reason.slice(0, 180) || "no reason given"}` },
  });
}

export async function adminPaymentAction(paymentId: string, event: "ADMIN_RELEASE" | "ADMIN_REFUND" | "REPORT_FILED", transferRef?: string) {
  const p = await db.payment.findUniqueOrThrow({ where: { id: paymentId } });
  if (event === "ADMIN_RELEASE") {
    const booking = await db.booking.findUniqueOrThrow({ where: { id: p.bookingId } });
    if (!p.payoutRequestedAt || !["COMPLETED", "ENDED_EARLY"].includes(booking.status)) throw new BookingError("The companion must request payout after the meeting ends.");
    if (p.provider === "CBE" && (!p.payoutAccountName || !p.payoutAccountNumber)) throw new BookingError("The companion must add their CBE payout details first.");
    if (p.status === "FROZEN" && await db.report.count({ where: { bookingId: p.bookingId, status: { not: "RESOLVED" } } })) throw new BookingError("Resolve the open report before sending a payout.");
    if (p.provider === "CBE" && !transferRef?.trim()) throw new BookingError("Enter the CBE transfer reference after you send the payout.");
    const status = await moveEscrow(p.id, p.status, event);
    if (p.provider === "CBE") await db.payment.update({ where: { id: p.id }, data: { payoutPaidAt: new Date(), payoutRef: transferRef!.trim().slice(0, 100) } });
    return status;
  }
  if (event === "ADMIN_REFUND" && p.provider === "CBE") {
    if (!transferRef?.trim()) throw new BookingError("Enter the CBE transfer reference after refunding the customer.");
    const status = await moveEscrow(p.id, p.status, event);
    await db.payment.update({ where: { id: p.id }, data: { refundAt: new Date(), refundRef: transferRef.trim().slice(0, 100) } });
    return status;
  }
  return moveEscrow(p.id, p.status, event);
}

export async function ratingFor(userId: string) {
  const agg = await db.review.aggregate({ where: { targetId: userId }, _avg: { stars: true }, _count: true });
  return { average: agg._avg.stars, count: agg._count };
}
