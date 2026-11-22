// Rules every booking request must pass. Pure function so it can be unit tested.
import { CATEGORIES, EARLIEST_START_HOUR, LATEST_END_HOUR, MAX_HOURS, isCategory } from "./constants";
import { addHours, addisClock } from "./time";
import { fitsAvailability, type Slot } from "./availability";

/** How long a companion has to answer a request (Booking Commitment). */
export const REQUEST_TTL_HOURS = 12;

/** A request expires after 12 h, or 1 h before the meeting would start if that is sooner. */
export function requestExpiry(now: Date, startAt: Date): Date {
  return new Date(Math.min(now.getTime() + REQUEST_TTL_HOURS * 3600_000, startAt.getTime() - 3600_000));
}

export type RuleUser = {
  id: string;
  role: string;
  gender: string;
  verificationStatus: string;
  banned: boolean;
};

export type RuleCompanion = RuleUser & {
  profile: {
    categories: string; womenOnly: boolean; available: boolean; publicPlaces?: boolean; slots?: Slot[];
    daytimeOnly?: boolean; maxHours?: number | null;
  } | null;
};

export type RuleVenue = { safeVenue: boolean; partner?: boolean; checked?: boolean } | null;

/** Public places the safety team has not checked yet, and companions who chose "daytime only", end by 6 pm. */
export const UNCHECKED_PLACE_END_HOUR = 18;

export type ExistingBooking = { startAt: Date; hours: number; status: string };

export type BookingRequest = {
  customer: RuleUser;
  companion: RuleCompanion;
  venue: RuleVenue;
  category: string;
  startAt: Date;
  hours: number;
  now: Date;
  companionBookings: ExistingBooking[];
};

const ACTIVE = new Set(["REQUESTED", "ACCEPTED", "PAID", "IN_PROGRESS"]);

export function validateBooking(req: BookingRequest): string[] {
  const errors: string[] = [];
  const { customer, companion, venue, category, startAt, hours, now } = req;

  if (customer.banned) errors.push("Your account is suspended.");
  if (customer.verificationStatus !== "APPROVED") errors.push("Verify your ID before booking.");
  if (customer.id === companion.id) errors.push("You can't book yourself.");

  if (companion.role !== "COMPANION" || !companion.profile) errors.push("This person is not a local friend.");
  else {
    if (companion.banned || companion.verificationStatus !== "APPROVED") errors.push("This local friend is not available.");
    if (!companion.profile.available) errors.push("This local friend is not taking bookings right now.");
    if (companion.profile.womenOnly && customer.gender !== "FEMALE") errors.push("This local friend only meets women.");
    if (!companion.profile.categories.split(",").includes(category)) errors.push("This local friend doesn't offer that service.");
    // Booking Commitment: only the companion's open times can be requested.
    const slots = companion.profile.slots;
    if (slots && !Number.isNaN(startAt.getTime()) && Number.isInteger(hours) && hours > 0) {
      if (slots.length === 0) errors.push("This local friend hasn't set open times yet.");
      else if (!fitsAvailability(slots, startAt, hours)) errors.push("Pick one of the local friend's open times.");
    }
  }

  if (!isCategory(category)) {
    errors.push("Choose a service.");
  } else if (!Number.isInteger(hours) || hours < CATEGORIES[category].minHours) {
    errors.push(`This service needs at least ${CATEGORIES[category].minHours} hour(s).`);
  }
  if (hours > MAX_HOURS) errors.push(`Bookings can be at most ${MAX_HOURS} hours.`);
  else if (companion.profile?.maxHours && hours > companion.profile.maxHours) {
    errors.push(`This local friend meets for at most ${companion.profile.maxHours} hour(s) at a time.`);
  }

  if (!venue) errors.push("Choose a venue.");
  else if (!venue.safeVenue) errors.push("This place is not available for meetings.");
  else if (venue.partner === false && companion.profile && companion.profile.publicPlaces === false) {
    errors.push("This local friend meets only at partner venues.");
  }

  if (Number.isNaN(startAt.getTime())) {
    errors.push("Choose a valid start time.");
    return errors;
  }
  if (startAt.getTime() < now.getTime() + 60 * 60_000) errors.push("Book at least 1 hour ahead.");

  const start = addisClock(startAt);
  const end = addisClock(addHours(startAt, hours));
  if (start.hour < EARLIEST_START_HOUR) errors.push("Meetings can start from 8:00 am.");
  const endsLate = end.dateKey !== start.dateKey || end.hour > LATEST_END_HOUR || (end.hour === LATEST_END_HOUR && end.minute > 0);
  const after6 = end.hour > UNCHECKED_PLACE_END_HOUR || (end.hour === UNCHECKED_PLACE_END_HOUR && end.minute > 0);
  if (endsLate) errors.push("Meetings must end by 9:00 pm.");
  else if (companion.profile?.daytimeOnly && after6) errors.push("This local friend meets only in the daytime, ending by 6:00 pm.");
  else if (venue?.checked === false && (end.hour > UNCHECKED_PLACE_END_HOUR || (end.hour === UNCHECKED_PLACE_END_HOUR && end.minute > 0))) {
    errors.push("This place hasn't been checked by the safety team yet, so meetings there must end by 6:00 pm.");
  }

  const newStart = startAt.getTime();
  const newEnd = addHours(startAt, hours).getTime();
  const clash = req.companionBookings.some((b) => {
    if (!ACTIVE.has(b.status)) return false;
    const s = b.startAt.getTime();
    const e = addHours(b.startAt, b.hours).getTime();
    return newStart < e && s < newEnd;
  });
  if (clash) errors.push("The local friend already has a booking at that time.");

  return errors;
}
