"use server";

import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { AREAS, CATEGORIES, isCategory } from "@/lib/constants";
import { backWith, str } from "./helpers";

/** "Tell us what you need": a request the safety team matches by hand when nobody offers it yet. */
export async function conciergeRequestAction(form: FormData) {
  const user = await getCurrentUser();
  const name = str(form, "name").slice(0, 40) || user?.name || "";
  const contact = str(form, "contact").slice(0, 60) || user?.phone || user?.email || "";
  const activityKey = str(form, "activity");
  const activity = isCategory(activityKey) ? CATEGORIES[activityKey].label : str(form, "activityOther").slice(0, 60);
  const area = (AREAS as readonly string[]).includes(str(form, "area")) ? str(form, "area") : "Anywhere";
  const whenText = str(form, "when").slice(0, 60);
  const note = str(form, "note").slice(0, 300);
  if (name.length < 2 || contact.length < 5) return backWith("/request", "error", "Write your name and a phone number or email so we can reach you.");
  if (!activity) return backWith("/request", "error", "Tell us what you'd like to do.");
  const recent = await db.conciergeRequest.count({ where: { contact, createdAt: { gte: new Date(Date.now() - 3600_000) } } });
  if (recent >= 3) return backWith("/request", "error", "We already have your requests. We'll be in touch soon.");
  await db.conciergeRequest.create({ data: { userId: user?.id ?? null, name, contact, activity, area, whenText: whenText || "Flexible", note } });
  return backWith("/", "notice", "Thanks! We'll find someone for you and get back to you, usually within a day.");
}
