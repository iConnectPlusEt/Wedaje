import type { CurrentUser } from "@/lib/auth";
import { isCategory } from "@/lib/constants";
import { INTERESTS } from "@/lib/match";

export type MessageProfileUser = Pick<CurrentUser,
  "role" | "name" | "gender" | "verificationStatus" | "photo" | "likes" | "interests" | "prefLanguages"
>;

/** Information companions need to identify who contacted them and plan a suitable platonic meetup. */
export function missingCustomerMessageProfile(user: MessageProfileUser): string[] {
  if (user.role !== "CUSTOMER") return [];
  const missing: string[] = [];
  if (user.name.trim().length < 2) missing.push("your name");
  if (user.gender === "UNSPECIFIED") missing.push("your gender");
  if (user.verificationStatus !== "APPROVED") missing.push("approved ID verification");
  if (!user.photo) missing.push("an approved profile photo");
  if (!user.likes.split(",").some((value) => isCategory(value.trim()))) missing.push("at least one activity");
  if (!user.interests.split(",").some((value) => INTERESTS.some((item) => item.key === value.trim()))) missing.push("at least one interest");
  if (!user.prefLanguages.split(",").some((value) => value.trim())) missing.push("at least one language");
  return missing;
}

export function customerMessageProfileComplete(user: MessageProfileUser): boolean {
  return missingCustomerMessageProfile(user).length === 0;
}
