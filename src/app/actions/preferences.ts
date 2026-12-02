"use server";

import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AREAS, LANGUAGES, isCategory } from "@/lib/constants";
import { INTERESTS } from "@/lib/match";
import { backWith, safeNext, str } from "./helpers";

/** Saves "What do you like?" and goes to the home page, which now shows "For you". */
export async function savePreferencesAction(form: FormData) {
  const user = await requireUser("/preferences");
  const pick = (name: string, allowed: (v: string) => boolean, max: number) =>
    [...new Set(form.getAll(name).map(String).filter(allowed))].slice(0, max).join(",");
  const area = str(form, "area");
  const budget = Number(str(form, "budget"));
  await db.user.update({
    where: { id: user.id },
    data: {
      likes: pick("likes", isCategory, 10),
      interests: pick("interests", (v) => INTERESTS.some((i) => i.key === v), 10),
      prefLanguages: pick("languages", (v) => (LANGUAGES as readonly string[]).includes(v), 6),
      prefArea: (AREAS as readonly string[]).includes(area) ? area : null,
      budget: Number.isInteger(budget) && budget >= 100 && budget <= 5000 ? budget : null,
      prefsSetAt: new Date(),
    },
  });
  return backWith(safeNext(str(form, "next"), "/"), "notice", "Saved. Here are local friends picked for you.");
}
