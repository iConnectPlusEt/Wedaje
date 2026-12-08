// Personal invite codes: each person gets a short code the first time they look for it. Someone who signs up with
// it is counted as invited by them (shown on Profile and to the safety team). Codes avoid look-alike letters.
import { randomInt } from "node:crypto";
import { db } from "./db";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I, L, O, 0, 1
export const INVITE_LENGTH = 6;

export function generateInviteCode(): string {
  return Array.from({ length: INVITE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

/** A code as typed or pasted (any case, stray spaces) → the stored form, or null if it can't be one. */
export function normalizeInvite(raw: string | null | undefined): string | null {
  const v = (raw ?? "").replace(/[\s-]/g, "").toUpperCase();
  return new RegExp(`^[${ALPHABET}]{${INVITE_LENGTH}}$`).test(v) ? v : null;
}

export const inviteLink = (base: string, code: string) => `${base.replace(/\/$/, "")}/signup?invite=${code}`;

/** The person's invite code, made on first use. */
export async function ensureInviteCode(userId: string): Promise<string> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { inviteCode: true } });
  if (user?.inviteCode) return user.inviteCode;
  for (let i = 0; i < 5; i++) {
    const code = generateInviteCode();
    try {
      const done = await db.user.updateMany({ where: { id: userId, inviteCode: null }, data: { inviteCode: code } });
      if (done.count === 1) return code;
      const again = await db.user.findUnique({ where: { id: userId }, select: { inviteCode: true } });
      if (again?.inviteCode) return again.inviteCode; // made by a parallel request
    } catch {
      // Taken by someone else (unique): try another.
    }
  }
  throw new Error("Could not make an invite code.");
}

/** Who owns this code (id and first name), or null. */
export async function inviterFor(raw: string | null | undefined) {
  const code = normalizeInvite(raw);
  if (!code) return null;
  return db.user.findUnique({ where: { inviteCode: code }, select: { id: true, name: true, banned: true } })
    .then((u) => (u && !u.banned ? { id: u.id, name: u.name } : null));
}

export const invitedCount = (userId: string) => db.user.count({ where: { invitedById: userId } });
