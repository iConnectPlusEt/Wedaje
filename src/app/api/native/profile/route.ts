import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AREAS, CATEGORY_KEYS, LANGUAGES, validName } from "@/lib/constants";
import { DEFAULT_SLOTS } from "@/lib/availability";
import { validRate } from "@/lib/pricing";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const profile = user.role === "COMPANION" ? await db.companionProfile.findUnique({ where: { userId: user.id }, include: { slots: true } }) : null;
  return NextResponse.json({ user: { id: user.id, name: user.name, gender: user.gender, email: user.email, phone: user.phone, role: user.role, verificationStatus: user.verificationStatus, photoStatus: user.photoStatus, hasPhoto: !!user.photo, pendingPhoto: !!user.pendingPhoto }, profile });
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { name?: string; gender?: string; bio?: string; categories?: string[]; languages?: string[]; areas?: string[]; hourlyRate?: number; headline?: string; occupation?: string; idealMeetup?: string; favoriteSpots?: string };
  const name = (body.name ?? user.name).trim().slice(0, 40);
  if (!validName(name)) return NextResponse.json({ error: "Use letters only for your first name." }, { status: 400 });
  if (user.role !== "COMPANION") {
    const gender = ["FEMALE", "MALE", "UNSPECIFIED"].includes(body.gender ?? "") ? body.gender! : user.gender;
    await db.user.update({ where: { id: user.id }, data: { name, gender } });
    return NextResponse.json({ ok: true });
  }
  const bio = (body.bio ?? "").trim().slice(0, 2000);
  const categories = [...new Set((body.categories ?? []).filter((x) => CATEGORY_KEYS.includes(x as never)))];
  const languages = [...new Set((body.languages ?? []).filter((x) => LANGUAGES.includes(x as never)))];
  const areas = [...new Set((body.areas ?? []).filter((x) => AREAS.includes(x as never)))];
  const hourlyRate = Number(body.hourlyRate);
  if (bio.length < 60) return NextResponse.json({ error: "Write at least 60 characters about yourself." }, { status: 400 });
  if (!categories.length || !areas.length) return NextResponse.json({ error: "Choose at least one activity and area." }, { status: 400 });
  if (!validRate(hourlyRate)) return NextResponse.json({ error: "Set a valid hourly rate (50 ETB or more)." }, { status: 400 });
  const profile = await db.companionProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, bio, categories: categories.join(","), languages: languages.join(","), areas: areas.join(","), hourlyRate, headline: (body.headline ?? "").slice(0, 70), occupation: (body.occupation ?? "").slice(0, 60), idealMeetup: (body.idealMeetup ?? "").slice(0, 300), favoriteSpots: (body.favoriteSpots ?? "").slice(0, 200), availabilityConfirmedAt: new Date() }, update: { bio, categories: categories.join(","), languages: languages.join(","), areas: areas.join(","), hourlyRate, headline: (body.headline ?? "").slice(0, 70), occupation: (body.occupation ?? "").slice(0, 60), idealMeetup: (body.idealMeetup ?? "").slice(0, 300), favoriteSpots: (body.favoriteSpots ?? "").slice(0, 200) } });
  await db.user.update({ where: { id: user.id }, data: { name, role: "COMPANION" } });
  const slots = await db.availability.count({ where: { profileId: profile.id } });
  if (!slots) await db.availability.createMany({ data: DEFAULT_SLOTS.map((slot) => ({ ...slot, profileId: profile.id })) });
  return NextResponse.json({ ok: true, profileId: profile.id, verificationStatus: user.verificationStatus, photoRequired: !user.photo && !user.pendingPhoto });
}
