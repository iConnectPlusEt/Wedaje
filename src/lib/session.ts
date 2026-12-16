import { getIronSession, type SessionOptions } from "iron-session";
import { cookies } from "next/headers";

export type PendingSignup = {
  name: string;
  phone?: string;
  email?: string;
  gender: string;
  passwordHash: string;
  code: string;
  expiresAt: number;
  wantsCompanion: boolean;
  invitedById?: string; // the person whose invite code they used
  next?: string; // where to send them after the ID check (e.g. the profile they were looking at)
};

export type SessionData = {
  userId?: string;
  /** Password changes increment the stored version to expire every older login cookie. */
  sessionVersion?: number;
  pending?: PendingSignup;
};

const secret = process.env.SESSION_SECRET;

export const sessionOptions: SessionOptions = {
  password: secret && secret.length >= 32 ? secret : "insecure-development-secret-please-set-SESSION_SECRET",
  cookieName: "wedaj_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 14,
  },
};

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}
