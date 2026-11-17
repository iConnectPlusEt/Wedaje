"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import {
  BookingError,
  cancelBooking,
  checkIn,
  endMeeting,
  loadBookingFor,
  markPaid,
  reportBooking,
  requestBooking,
  respondToBooking,
  reviewBooking,
  safetyOk,
} from "@/lib/bookings";
import { startPayment } from "@/lib/adapters/payments";
import { parseAddisLocal } from "@/lib/time";
import { backWith, isRedirect, str } from "./helpers";

async function run(path: string, fn: () => Promise<unknown>, notice?: string) {
  try {
    await fn();
  } catch (e) {
    if (isRedirect(e)) throw e;
    if (e instanceof BookingError) backWith(path, "error", e.message);
    console.error(e);
    backWith(path, "error", "Something went wrong. Please try again.");
  }
  if (notice) backWith(path, "notice", notice);
  redirect(path);
}

export async function requestBookingAction(form: FormData) {
  const companionId = str(form, "companionId");
  const back = `/companions/${companionId}`;
  const user = await requireUser(back);
  const startAt = parseAddisLocal(str(form, "startAt")) ?? new Date(NaN);
  let bookingId = "";
  try {
    const b = await requestBooking(user, {
      companionId,
      venueId: str(form, "venueId"),
      category: str(form, "category"),
      startAt,
      hours: Number(str(form, "hours")),
      note: str(form, "note"),
    });
    bookingId = b.id;
  } catch (e) {
    if (e instanceof BookingError) backWith(back, "error", e.message);
    throw e;
  }
  redirect(`/bookings/${bookingId}?notice=${encodeURIComponent("Request sent. You'll pay once the companion accepts.")}`);
}

export async function respondAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  await run(`/bookings/${id}`, () => respondToBooking(user, id, str(form, "answer") === "accept"));
}

export async function cancelAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  await run(`/bookings/${id}`, () => cancelBooking(user, id), "Booking cancelled.");
}

export async function payAction(form: FormData) {
  const id = str(form, "bookingId");
  const path = `/bookings/${id}`;
  const user = await requireUser(path);
  const booking = await loadBookingFor(user, id).catch(() => null);
  if (!booking || booking.customerId !== user.id) backWith(path, "error", "Only the customer can pay.");
  if (booking.status !== "ACCEPTED") backWith(path, "error", "This booking can't be paid now.");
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
    backWith(path, "error", "The payment could not be started. Please try again.");
  }
  if (checkoutUrl) redirect(checkoutUrl);
  backWith(path, "notice", "Payment received and held until your meeting ends.");
}

export async function checkInAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  await run(`/bookings/${id}`, () => checkIn(user, id, str(form, "code")), "Checked in.");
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
  await run(`/bookings/${id}`, () => reviewBooking(user, id, Number(str(form, "stars")), str(form, "comment")), "Thanks for your rating.");
}

export async function reportAction(form: FormData) {
  const id = str(form, "bookingId");
  const user = await requireUser(`/bookings/${id}`);
  await run(
    `/bookings/${id}`,
    () => reportBooking(user, id, str(form, "category"), str(form, "description")),
    "Report received. A person from the safety team will reply within 1 hour. The payment is frozen until it's resolved.",
  );
}
