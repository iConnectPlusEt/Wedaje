"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { paymentsMode } from "@/lib/config";
import { db } from "@/lib/db";
import {
  BookingError,
  cancelBooking,
  reportNotHappened,
  checkIn,
  submitCbeTransfer,
  requestPayout,
  endMeeting,
  loadBookingFor,
  markPaid,
  reportBooking,
  requestBooking,
  respondToBooking,
  suggestTime,
  answerSuggestion,
  reviewBooking,
  safetyOk,
} from "@/lib/bookings";
import { startPayment } from "@/lib/adapters/payments";
import { parseAddisLocal } from "@/lib/time";
import { agreedPlace, PlaceError } from "@/lib/places";
import { backWith, isRedirect, str } from "./helpers";
import { parseGuest } from "@/lib/guest-rules";
import { guestCheckIn } from "@/lib/guests";

async function run(path: string, fn: () => Promise<unknown>, notice?: string) {
  try {
    await fn();
  } catch (e) {
    if (isRedirect(e)) throw e;
    if (e instanceof BookingError) return backWith(path, "error", e.message);
    console.error(e);
    return backWith(path, "error", "Something went wrong. Please try again.");
  }
  if (notice) return backWith(path, "notice", notice);
  redirect(path);
}

export async function requestBookingAction(form: FormData) {
  const companionId = str(form, "companionId");
  const back = `/companions/${companionId}`;
  const user = await requireUser(back);
  if (form.get("platonic") !== "on") return backWith(back, "error", "Please agree to the platonic-only rules to send a request.");
  const startAt = parseAddisLocal(str(form, "startAt")) ?? new Date(NaN);
  let guest: { guestName: string; guestPhone: string } | undefined;
  if (form.get("forGuest") === "on") {
    const g = parseGuest({ name: str(form, "guestName"), phone: str(form, "guestPhone"), agreed: form.get("guestOk") === "on" });
    if ("error" in g) return backWith(back, "error", g.error);
    guest = g;
  }
  let bookingId = "";
  let venueId = str(form, "venueId");
  if (!venueId) {
    try {
      venueId = (await agreedPlace(user.id, str(form, "placeName"), str(form, "placeArea"), str(form, "placeMap"))).id;
    } catch (e) {
      if (e instanceof PlaceError) return backWith(back, "error", e.message);
      throw e;
    }
  }
  try {
    const b = await requestBooking(user, {
      companionId,
      venueId,
      category: str(form, "category"),
      startAt,
      hours: Number(str(form, "hours")),
      note: str(form, "note"),
      guest,
    });
    bookingId = b.id;
  } catch (e) {
    if (e instanceof BookingError) return backWith(back, "error", e.message);
    throw e;
  }
  return backWith(`/bookings/${bookingId}`, "notice", guest
    ? "Request sent. Share the guest link below with your guest; you'll be told when the local friend answers."
    : "Request sent. You'll pay once the local friend accepts.");
}

export async function respondAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  const accept = str(form, "answer") === "accept";
  if (accept && form.get("platonic") !== "on") return backWith(`/bookings/${id}`, "error", "Please agree to the platonic-only rules to accept.");
  await run(`/bookings/${id}`, () => respondToBooking(user, id, accept));
}

export async function cancelAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  await run(`/bookings/${id}`, () => cancelBooking(user, id, new Date(), str(form, "reason")), "Booking cancelled.");
}

export async function notHappenedAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  await run(`/bookings/${id}`, () => reportNotHappened(user, id, str(form, "reason")), "Thanks. We noted that the meeting didn't happen. No fee is owed.");
}

export async function suggestTimeAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  const startAt = parseAddisLocal(str(form, "startAt"));
  if (!startAt) return backWith(`/bookings/${id}`, "error", "Choose a time to suggest.");
  await run(`/bookings/${id}`, () => suggestTime(user, id, startAt!), "Time suggested. The customer will see it.");
}

export async function answerSuggestionAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  const accept = str(form, "answer") === "accept";
  await run(`/bookings/${id}`, () => answerSuggestion(user, id, accept), accept ? "New time accepted. Your booking is confirmed." : "Request closed.");
}

export async function payAction(form: FormData) {
  const id = str(form, "bookingId");
  const path = `/bookings/${id}`;
  const user = await requireUser(path);
  if (paymentsMode() === "cbe") return backWith(path, "error", "Send the CBE transfer and enter its reference here.");
  const booking = await loadBookingFor(user, id).catch(() => null);
  if (!booking || booking.customerId !== user.id) return backWith(path, "error", "Only the customer can pay.");
  if (booking.status !== "ACCEPTED") return backWith(path, "error", "This booking can't be paid now.");
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  let checkoutUrl: string | null = null;
  try {
    const start = await startPayment({
      bookingId: booking.id,
      amountEtb: booking.total,
      firstName: user.name,
      email: user.email,
      phone: user.phone,
      returnUrl: `${origin}/api/payments/chapa/return/${booking.id}`,
    });
    if (start.provider === "MOCK") await markPaid(booking.id, "MOCK", start.ref);
    else checkoutUrl = start.checkoutUrl;
  } catch (e) {
    console.error(e);
    return backWith(path, "error", "The payment could not be started. Please try again.");
  }
  if (checkoutUrl) redirect(checkoutUrl);
  return backWith(path, "notice", "Payment received and held until your meeting ends.");
}

export async function cbeTransferAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  await run(`/bookings/${id}`, () => submitCbeTransfer(user, id, str(form, "reference")), "Transfer reference sent. Wedaj will confirm your payment after checking the CBE account.");
}

export async function requestPayoutAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  await run(`/bookings/${id}`, () => requestPayout(user, id, str(form, "accountName"), str(form, "accountNumber")), "Withdrawal requested. Wedaj will send your payout and update this booking.");
}

export async function checkInAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  const lat = Number(str(form, "lat"));
  const lng = Number(str(form, "lng"));
  const proof = str(form, "code") ? { code: str(form, "code") } : { lat: Number.isFinite(lat) && str(form, "lat") ? lat : undefined, lng: Number.isFinite(lng) && str(form, "lng") ? lng : undefined };
  await run(`/bookings/${id}`, () => checkIn(user, id, proof), "Checked in.");
}

export async function safetyOkAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  await run(`/bookings/${id}`, () => safetyOk(user, id), "Thanks, the safety team knows you're OK.");
}

export async function endMeetingAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  await run(`/bookings/${id}`, () => endMeeting(user, id), "Meeting ended. Please rate it.");
}

export async function reviewAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  const yesNo = (k: string) => (str(form, k) === "yes" ? true : str(form, k) === "no" ? false : undefined);
  const answers = { onTime: yesNo("onTime"), paidAsAgreed: yesNo("paidAsAgreed"), feltSafe: yesNo("feltSafe") };
  await run(`/bookings/${id}`, () => reviewBooking(user, id, Number(str(form, "stars")), str(form, "comment"), answers), "Thanks. Your review appears once the other person has reviewed too.");
}

export async function reportAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  await run(
    `/bookings/${id}`,
    () => reportBooking(user, id, str(form, "category"), str(form, "description")),
    "Report received. The Wedaj safety team will look at it as soon as possible. In danger, call police: 991.",
  );
}

/** Creates (once) the private "share my meeting" link a person can send to someone they trust. */
export async function shareMeetingAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  const b = await loadBookingFor(user, id).catch(() => null);
  if (!b || (b.customerId !== user.id && b.companionId !== user.id)) return backWith(`/bookings/${id}`, "error", "Only the people in this booking can share it.");
  // Each person gets their own link, so it can only ever show that person's live location.
  const mine = b.customerId === user.id ? "shareToken" : "companionShareToken";
  if (!b[mine]) {
    await db.booking.update({ where: { id: b.id }, data: { [mine]: randomBytes(18).toString("base64url") } });
  }
  redirect(`/bookings/${id}?shared=1#share`);
}

/** Check-in from a guest's link (no account): proof is the counter code or the phone's location. */
export async function guestCheckInAction(form: FormData) {
  const token = str(form, "bookingId");
  if (!/^[A-Za-z0-9_-]{32}$/.test(token)) redirect("/");
  const back = `/guest/${token}`;
  const lat = Number(str(form, "lat"));
  const lng = Number(str(form, "lng"));
  const proof = str(form, "code") ? { code: str(form, "code") } : { lat: str(form, "lat") ? lat : undefined, lng: str(form, "lng") ? lng : undefined };
  try {
    await guestCheckIn(token, proof);
  } catch (e) {
    if (e instanceof BookingError) return backWith(back, "error", e.message);
    throw e;
  }
  return backWith(back, "notice", "You're checked in. Enjoy the meeting!");
}
