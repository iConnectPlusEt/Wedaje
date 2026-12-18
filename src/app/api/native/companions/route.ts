import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listCompanions } from "@/lib/companion-list";
import { photoUrl } from "@/lib/photos";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const viewer = await getCurrentUser();
  const q = request.nextUrl.searchParams;
  const companions = await listCompanions({ viewerId: viewer?.id, q: q.get("q") ?? undefined, area: q.get("area") ?? undefined, category: q.get("category") ?? undefined, language: q.get("language") ?? undefined, women: q.get("women") === "1", maxPrice: Number(q.get("maxPrice")) || undefined });
  return NextResponse.json({ companions: companions.slice(0, 100).map((c) => ({
    id: c.user.id, name: c.user.name, age: c.age, photoUrl: photoUrl(viewer, c.user), headline: c.profile.headline,
    bio: c.profile.bio, categories: c.profile.categories.split(",").filter(Boolean), languages: c.profile.languages.split(",").filter(Boolean),
    areas: c.profile.areas.split(",").filter(Boolean), hourlyRate: c.profile.hourlyRate, rating: c.rating, reviewCount: c.reviewCount,
    completedMeetings: c.completed, verified: true, availableToday: c.today,
  })) }, { headers: { "Cache-Control": "no-store" } });
}
