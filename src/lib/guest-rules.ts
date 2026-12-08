// Booking for someone else (a relative or friend in Addis). Pure rules, unit tested.
import { validName } from "./constants";

export type GuestInput = { name: string; phone: string; agreed: boolean };

/** Ethiopian mobile 09… / 07… / +251… → 0XXXXXXXXX, or null. */
export function ethiopianMobile(raw: string): string | null {
  const digits = raw.replace(/[\s()-]/g, "").replace(/[^\d+]/g, "");
  const m = /^(?:\+?251|0)([79]\d{8})$/.exec(digits);
  return m ? `0${m[1]}` : null;
}

export function parseGuest(g: GuestInput): { guestName: string; guestPhone: string } | { error: string } {
  const name = g.name.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 40 || !validName(name)) return { error: "Enter your guest's first name (letters only)." };
  const phone = ethiopianMobile(g.phone);
  if (!phone) return { error: "Enter your guest's Ethiopian mobile number (09… or 07…), so the local friend and our safety team can reach them." };
  if (!g.agreed) return { error: "Please confirm your guest is 18 or older and has agreed to meet." };
  return { guestName: name, guestPhone: phone };
}

/** The local friend sees the guest's phone only for a confirmed meeting, from 3 hours before until it ends. */
export function guestPhoneVisible(b: { status: string; startAt: Date; hours: number }, now: Date): boolean {
  if (b.status !== "PAID" && b.status !== "IN_PROGRESS") return false;
  const start = b.startAt.getTime();
  return now.getTime() >= start - 3 * 3_600_000 && now.getTime() <= start + b.hours * 3_600_000;
}

/** The guest link works until a day after the meeting ends. */
export function guestLinkOpen(b: { startAt: Date; hours: number }, now: Date): boolean {
  return now.getTime() <= b.startAt.getTime() + (b.hours + 24) * 3_600_000;
}
