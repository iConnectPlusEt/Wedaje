import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { cbePaymentDetails, paymentsMode } from "@/lib/config";
import { AREAS, CATEGORIES, LANGUAGES } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  return NextResponse.json({ paymentsMode: paymentsMode(), cbe: paymentsMode() === "cbe" ? cbePaymentDetails() : null, categories: Object.entries(CATEGORIES).map(([key, value]) => ({ key, label: value.label })), areas: AREAS, languages: LANGUAGES }, { headers: { "Cache-Control": "no-store" } });
}
