import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { generateCode, sendCode } from "@/lib/adapters/sms";
import { signupNeedsCode } from "@/lib/config";
import { validName } from "@/lib/constants";
import { inviterFor, normalizeInvite } from "@/lib/invites";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ user: null }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return NextResponse.json({ user: { id: user.id, name: user.name, role: user.role, email: user.email, phone: user.phone, language: user.language, verificationStatus: user.verificationStatus, photo: user.photo, profileComplete: user.role !== "COMPANION" || !!user.profile } }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({})) as { action?: string; contact?: string; password?: string; name?: string; gender?: string; wantsCompanion?: boolean; invite?: string; code?: string };
  const session = await getSession();
  if (body.action === "logout") {
    session.destroy();
    return NextResponse.json({ ok: true });
  }
  if (body.action === "signup-start") {
    const name = (body.name ?? "").trim();
    const contact = (body.contact ?? "").trim().replace(/\s+/g, "");
    const password = body.password ?? "";
    const email = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(contact) ? contact.toLowerCase() : null;
    const phoneMatch = /^(?:\+?251|0)([79]\d{8})$/.exec(contact.replace(/[^\d+]/g, ""));
    const phone = phoneMatch ? `0${phoneMatch[1]}` : null;
    if (name.length < 2 || !validName(name)) return NextResponse.json({ error: "Enter a valid first name." }, { status: 400 });
    if ((!phone && !email) || password.length < 8) return NextResponse.json({ error: "Enter an Ethiopian mobile or email, and a password with at least 8 characters." }, { status: 400 });
    const exists = await db.user.findFirst({ where: phone ? { phone } : { email: email! } });
    if (exists) return NextResponse.json({ error: "An account already uses that phone or email. Try logging in." }, { status: 409 });
    const gender = ["FEMALE", "MALE", "UNSPECIFIED"].includes(body.gender ?? "") ? body.gender! : "UNSPECIFIED";
    const wantsCompanion = body.wantsCompanion === true;
    const invitedById = (await inviterFor(normalizeInvite(body.invite ?? "")))?.id;
    const passwordHash = await bcrypt.hash(password, 10);
    if (signupNeedsCode()) {
      const code = generateCode();
      session.pending = { name: name.slice(0, 40), ...(phone ? { phone } : { email: email! }), gender, passwordHash, code, expiresAt: Date.now() + 10 * 60_000, wantsCompanion, ...(invitedById ? { invitedById } : {}) };
      await session.save();
      await sendCode(phone ?? email!, code);
      return NextResponse.json({ needsCode: true, destination: phone ?? email });
    }
    const user = await db.user.create({ data: { name: name.slice(0, 40), ...(phone ? { phone } : { email: email! }), gender, passwordHash, role: wantsCompanion ? "COMPANION" : "CUSTOMER", ...(invitedById ? { invitedById } : {}) } });
    session.userId = user.id;
    session.sessionVersion = user.sessionVersion;
    await session.save();
    return NextResponse.json({ needsCode: false, user: { id: user.id, name: user.name, role: user.role, verificationStatus: user.verificationStatus } }, { status: 201 });
  }
  if (body.action === "signup-verify") {
    const pending = session.pending;
    if (!pending || pending.expiresAt < Date.now()) return NextResponse.json({ error: "That code expired. Start sign-up again." }, { status: 400 });
    if ((body.code ?? "").trim() !== pending.code) return NextResponse.json({ error: "That code is not right. Check it and try again." }, { status: 400 });
    const data = { name: pending.name, phone: pending.phone, email: pending.email, gender: pending.gender, passwordHash: pending.passwordHash };
    const wantsCompanion = pending.wantsCompanion;
    const invitedById = pending.invitedById;
    const user = await db.user.create({ data: { ...data, role: wantsCompanion ? "COMPANION" : "CUSTOMER", ...(invitedById ? { invitedById } : {}) } });
    session.pending = undefined;
    session.userId = user.id;
    session.sessionVersion = user.sessionVersion;
    await session.save();
    return NextResponse.json({ needsCode: false, user: { id: user.id, name: user.name, role: user.role, verificationStatus: user.verificationStatus } }, { status: 201 });
  }
  const contact = (body.contact ?? "").trim().replace(/\s+/g, "");
  const password = body.password ?? "";
  const email = /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(contact) ? contact.toLowerCase() : null;
  const phoneDigits = contact.replace(/[^\d+]/g, "");
  const phoneMatch = /^(?:\+?251|0)([79]\d{8})$/.exec(phoneDigits);
  const phone = phoneMatch ? `0${phoneMatch[1]}` : null;
  if ((!phone && !email) || password.length < 1) return NextResponse.json({ error: "Enter your phone or email and password." }, { status: 400 });
  const key = phone ?? email!;
  const since = new Date(Date.now() - 15 * 60_000);
  if (await db.auditLog.count({ where: { action: "login.fail", target: key, createdAt: { gte: since } } }) >= 10) {
    return NextResponse.json({ error: "Too many tries. Wait 15 minutes or reset your password." }, { status: 429 });
  }
  const user = await db.user.findFirst({ where: phone ? { phone } : { email: email! } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    await db.auditLog.create({ data: { actorId: "-", action: "login.fail", target: key } });
    return NextResponse.json({ error: "Phone, email or password is not right." }, { status: 401 });
  }
  if (user.banned) return NextResponse.json({ error: "This account is suspended. Contact the safety team." }, { status: 403 });
  session.userId = user.id;
  session.sessionVersion = user.sessionVersion;
  await session.save();
  await db.auditLog.create({ data: { actorId: user.id, action: "login.native", target: user.id } });
  return NextResponse.json({ user: { id: user.id, name: user.name, role: user.role, email: user.email, phone: user.phone, language: user.language, verificationStatus: user.verificationStatus, isAdmin: isAdmin(user) } }, { headers: { "Cache-Control": "no-store" } });
}
