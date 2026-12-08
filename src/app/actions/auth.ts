"use server";
import { isAdmin } from "@/lib/auth";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { generateCode, sendCode } from "@/lib/adapters/sms";
import { signupNeedsCode } from "@/lib/config";
import { validName } from "@/lib/constants";
import { backWith, safeNext, str } from "./helpers";
import { inviterFor, normalizeInvite } from "@/lib/invites";

function parseContact(raw: string): { phone?: string; email?: string } | null {
  const v = raw.replace(/\s+/g, "");
  if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) return { email: v.toLowerCase() };
  const digits = v.replace(/[^\d+]/g, "");
  // Ethiopian mobile: 09xxxxxxxx / 07xxxxxxxx, or +2519xxxxxxxx / +2517xxxxxxxx
  const m = /^(?:\+?251|0)([79]\d{8})$/.exec(digits);
  if (m) return { phone: `0${m[1]}` };
  return null;
}

async function createUser(p: { name: string; phone?: string; email?: string; gender: string; passwordHash: string; wantsCompanion: boolean; invitedById?: string }) {
  return db.user.create({
    data: {
      name: p.name,
      phone: p.phone,
      email: p.email,
      gender: p.gender,
      passwordHash: p.passwordHash,
      role: p.wantsCompanion ? "COMPANION" : "CUSTOMER",
      ...(p.invitedById ? { invitedById: p.invitedById } : {}),
    },
  });
}

export async function signupStart(form: FormData) {
  const name = str(form, "name");
  const contact = parseContact(str(form, "contact"));
  const password = str(form, "password");
  const gender = ["FEMALE", "MALE", "UNSPECIFIED"].includes(str(form, "gender")) ? str(form, "gender") : "UNSPECIFIED";
  const wantsCompanion = form.get("wantsCompanion") === "on" || str(form, "as") === "companion";
  const next = safeNext(str(form, "next"), "");
  const invite = normalizeInvite(str(form, "invite"));
  const keep = new URLSearchParams({ ...(wantsCompanion ? { as: "companion" } : {}), ...(next ? { next } : {}), ...(name ? { name: name.slice(0, 40) } : {}), ...(invite ? { invite } : {}) }).toString();
  const back = `/signup${keep ? `?${keep}` : ""}`;
  if (name.length < 2) return backWith(back, "error", "Enter your first name.");
  if (!validName(name)) return backWith(back, "error", "Use letters only for your first name (spaces, hyphens and apostrophes are fine).");
  if (!contact) return backWith(back, "error", "Enter an Ethiopian mobile number (09… or 07…) or an email address.");
  if (password.length < 8) return backWith(back, "error", "Use a password with at least 8 characters.");
  const exists = await db.user.findFirst({ where: contact.phone ? { phone: contact.phone } : { email: contact.email } });
  if (exists) return backWith(back, "error", "An account already uses that phone or email. Try logging in.");

  const invitedById = (await inviterFor(invite))?.id;
  const session = await getSession();
  if (!signupNeedsCode()) {
    // Pilot mode: no SMS provider yet. The account is created straight away, but it cannot book or be booked
    // until the safety team has reviewed its ID.
    const user = await createUser({
      name: name.slice(0, 40), ...contact, gender, passwordHash: await bcrypt.hash(password, 10), wantsCompanion, invitedById,
    });
    session.userId = user.id;
    await session.save();
    if (wantsCompanion) redirect("/become-companion");
    return welcome(next);
  }

  const code = generateCode();
  session.pending = {
    name: name.slice(0, 40),
    ...contact,
    gender,
    passwordHash: await bcrypt.hash(password, 10),
    code,
    expiresAt: Date.now() + 10 * 60_000,
    wantsCompanion,
    ...(invitedById ? { invitedById } : {}),
    ...(next ? { next } : {}),
  };
  await session.save();
  await sendCode(contact.phone ?? contact.email!, code);
  redirect("/signup/code");
}

export async function signupVerify(form: FormData) {
  const session = await getSession();
  const pending = session.pending;
  if (!pending || pending.expiresAt < Date.now()) {
    session.pending = undefined;
    await session.save();
    return backWith("/signup", "error", "That code expired. Please start again.");
  }
  if (str(form, "code") !== pending.code) return backWith("/signup/code", "error", "That code is not right. Check it and try again.");
  const { next, ...data } = pending;
  const user = await createUser(data);
  session.pending = undefined;
  session.userId = user.id;
  await session.save();
  if (pending.wantsCompanion) redirect("/become-companion");
  return welcome(next ?? "");
}

const MAX_LOGIN_FAILURES = 10;
const LOGIN_WINDOW_MS = 15 * 60_000;

/** Customers browse and message first; the ID check is asked only when they book. */
function welcome(next: string) {
  // Straight back to the profile they came from; otherwise a quick "What do you like?" for better matches.
  return backWith(next || "/preferences", "notice", "Welcome to Wedaj! Look around and message anyone. We'll ask for a quick ID check when you book.");
}

export async function login(form: FormData) {
  const next = safeNext(str(form, "next"));
  const contact = parseContact(str(form, "contact"));
  const password = str(form, "password");
  const fail = () => backWith(`/login?next=${encodeURIComponent(next)}`, "error", "Phone, email or password is not right.");
  if (!contact) return fail();
  const key = contact.phone ?? contact.email!;
  const since = new Date(Date.now() - LOGIN_WINDOW_MS);
  if ((await db.auditLog.count({ where: { action: "login.fail", target: key, createdAt: { gte: since } } })) >= MAX_LOGIN_FAILURES) {
    return backWith(`/login?next=${encodeURIComponent(next)}`, "error", "Too many tries. Wait 15 minutes, or use \"Forgot password?\".");
  }
  const user = await db.user.findFirst({ where: contact.phone ? { phone: contact.phone } : { email: contact.email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    await db.auditLog.create({ data: { actorId: "-", action: "login.fail", target: key } });
    return fail();
  }
  if (user!.banned) return backWith("/login", "error", "This account is suspended. Contact the safety team.");
  const session = await getSession();
  session.userId = user!.id;
  await session.save();
  redirect(isAdmin(user) && next === "/dashboard" ? "/admin" : next);
}

export async function logout() {
  const session = await getSession();
  session.destroy();
  redirect("/");
}

export async function setLanguage(form: FormData) {
  const lang = str(form, "lang") === "am" ? "am" : "en";
  (await cookies()).set("lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  redirect(safeNext(str(form, "back"), "/"));
}

/**
 * "Forgot password": there is no SMS provider yet, so the safety team calls the number, confirms it is the owner,
 * and sets a temporary password from the admin dashboard. The reply is the same whether or not the number has an
 * account, so nobody can use this page to find out who is on Wedaj.
 */
export async function requestPasswordHelp(form: FormData) {
  const contact = parseContact(str(form, "contact"));
  if (!contact) return backWith("/forgot", "error", "Enter the Ethiopian mobile number (09… or 07…) or email you signed up with.");
  const user = await db.user.findFirst({ where: contact.phone ? { phone: contact.phone } : { email: contact.email } });
  if (user && !user.banned) {
    const recent = await db.auditLog.count({ where: { action: "password.help", target: user.id, createdAt: { gte: new Date(Date.now() - 3600_000) } } });
    if (!recent) await db.auditLog.create({ data: { actorId: user.id, action: "password.help", target: user.id } });
  }
  redirect("/forgot?sent=1");
}

/** Signed-in people change their own password (for example after the safety team gave them a temporary one). */
export async function changePasswordAction(form: FormData) {
  const session = await getSession();
  const user = session.userId ? await db.user.findUnique({ where: { id: session.userId } }) : null;
  if (!user) redirect("/login?next=/profile");
  const current = str(form, "current");
  const next = str(form, "password");
  if (!(await bcrypt.compare(current, user.passwordHash))) return backWith("/profile#password", "error", "Your current password is not right.");
  if (next.length < 8) return backWith("/profile#password", "error", "Use a new password with at least 8 characters.");
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
  return backWith("/profile#password", "notice", "Password changed.");
}

/** Log out, then go to the login page (e.g. to switch to the admin account). */
export async function logoutTo(form: FormData) {
  const session = await getSession();
  session.destroy();
  const next = safeNext(str(form, "next"), "/dashboard");
  redirect(`/login?next=${encodeURIComponent(next)}`);
}

/** "Ask to delete my account": logged for the safety team, who delete the data and confirm within 30 days. */
export async function requestDeletionAction() {
  const session = await getSession();
  if (!session.userId) redirect("/login?next=/profile");
  const recent = await db.auditLog.count({ where: { action: "account.delete_request", target: session.userId, createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
  if (!recent) await db.auditLog.create({ data: { actorId: session.userId, action: "account.delete_request", target: session.userId } });
  return backWith("/profile", "notice", "We received your request. The safety team will delete your account and information within 30 days and let you know.");
}
