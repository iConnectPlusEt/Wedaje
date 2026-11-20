"use server";
import { isAdmin } from "@/lib/auth";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { generateCode, sendCode } from "@/lib/adapters/sms";
import { signupNeedsCode } from "@/lib/config";
import { nameProblem } from "@/lib/profile-rules";
import { backWith, safeNext, str } from "./helpers";

function parseContact(raw: string): { phone?: string; email?: string } | null {
  const v = raw.replace(/\s+/g, "");
  if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v)) return { email: v.toLowerCase() };
  const digits = v.replace(/[^\d+]/g, "");
  // Ethiopian mobile: 09xxxxxxxx / 07xxxxxxxx, or +2519xxxxxxxx / +2517xxxxxxxx
  const m = /^(?:\+?251|0)([79]\d{8})$/.exec(digits);
  if (m) return { phone: `0${m[1]}` };
  return null;
}

async function createUser(p: { name: string; phone?: string; email?: string; gender: string; passwordHash: string; wantsCompanion: boolean }) {
  return db.user.create({
    data: {
      name: p.name,
      phone: p.phone,
      email: p.email,
      gender: p.gender,
      passwordHash: p.passwordHash,
      role: p.wantsCompanion ? "COMPANION" : "CUSTOMER",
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
  const keep = new URLSearchParams({ ...(wantsCompanion ? { as: "companion" } : {}), ...(next ? { next } : {}), ...(name ? { name: name.slice(0, 40) } : {}) }).toString();
  const back = `/signup${keep ? `?${keep}` : ""}`;
  const after = (path: string) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);
  const nameIssue = nameProblem(name);
  if (nameIssue) backWith(back, "error", nameIssue);
  if (!contact) backWith(back, "error", "Enter an Ethiopian mobile number (09… or 07…) or an email address.");
  if (password.length < 8) backWith(back, "error", "Use a password with at least 8 characters.");
  const exists = await db.user.findFirst({ where: contact.phone ? { phone: contact.phone } : { email: contact.email } });
  if (exists) backWith(back, "error", "An account already uses that phone or email. Try logging in.");

  const session = await getSession();
  if (!signupNeedsCode()) {
    // Pilot mode: no SMS provider yet. The account is created straight away, but it cannot book or be booked
    // until the safety team has reviewed its ID.
    const user = await createUser({
      name: name.slice(0, 40), ...contact, gender, passwordHash: await bcrypt.hash(password, 10), wantsCompanion,
    });
    session.userId = user.id;
    await session.save();
    redirect(wantsCompanion ? "/become-companion" : after("/verify"));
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
    backWith("/signup", "error", "That code expired. Please start again.");
  }
  if (str(form, "code") !== pending.code) backWith("/signup/code", "error", "That code is not right. Check it and try again.");
  const { next, ...data } = pending;
  const user = await createUser(data);
  session.pending = undefined;
  session.userId = user.id;
  await session.save();
  redirect(pending.wantsCompanion ? "/become-companion" : next ? `/verify?next=${encodeURIComponent(next)}` : "/verify");
}

export async function login(form: FormData) {
  const next = safeNext(str(form, "next"));
  const contact = parseContact(str(form, "contact"));
  const password = str(form, "password");
  const fail = () => backWith(`/login?next=${encodeURIComponent(next)}`, "error", "Phone, email or password is not right.");
  if (!contact) fail();
  const user = await db.user.findFirst({ where: contact!.phone ? { phone: contact!.phone } : { email: contact!.email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) fail();
  if (user!.banned) backWith("/login", "error", "This account is suspended. Contact the safety team.");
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
  if (!contact) backWith("/forgot", "error", "Enter the Ethiopian mobile number (09… or 07…) or email you signed up with.");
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
  if (!(await bcrypt.compare(current, user.passwordHash))) backWith("/profile#password", "error", "Your current password is not right.");
  if (next.length < 8) backWith("/profile#password", "error", "Use a new password with at least 8 characters.");
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await bcrypt.hash(next, 10) } });
  backWith("/profile#password", "notice", "Password changed.");
}

/** Log out, then go to the login page (e.g. to switch to the admin account). */
export async function logoutTo(form: FormData) {
  const session = await getSession();
  session.destroy();
  const next = safeNext(str(form, "next"), "/dashboard");
  redirect(`/login?next=${encodeURIComponent(next)}`);
}
