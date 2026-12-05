import type { Prisma } from "@prisma/client";

/** Filters for the safety team's People page. Admin accounts are never listed. */
export type PeopleFilter = { q: string; role: string; status: string };

export const PEOPLE_ROLES = [
  { key: "all", label: "Everyone" },
  { key: "COMPANION", label: "Local friends" },
  { key: "CUSTOMER", label: "Customers" },
] as const;

export const PEOPLE_STATUSES = [
  { key: "all", label: "Any status" },
  { key: "PENDING", label: "Waiting for ID check" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Not approved" },
  { key: "UNVERIFIED", label: "No ID sent" },
  { key: "BANNED", label: "Banned" },
] as const;

export const STATUS_LABEL: Record<string, string> = {
  PENDING: "Waiting for ID check",
  APPROVED: "Approved",
  REJECTED: "Not approved",
  UNVERIFIED: "No ID sent",
  BANNED: "Banned",
};
export const STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-accent-soft text-accent-dark",
  APPROVED: "bg-brand-soft text-brand-dark",
  REJECTED: "bg-danger-soft text-danger",
  UNVERIFIED: "bg-soft text-muted",
  BANNED: "bg-danger text-white",
};

/** "Contains, any case": Postgres needs to be told; SQLite's LIKE already ignores case. */
function like(q: string): Prisma.StringFilter {
  return /^postgres(ql)?:\/\//.test(process.env.DATABASE_URL ?? "") ? ({ contains: q, mode: "insensitive" } as Prisma.StringFilter) : { contains: q };
}

export function peopleWhere(f: PeopleFilter): Prisma.UserWhereInput {
  const and: Prisma.UserWhereInput[] = [{ role: { not: "ADMIN" } }];
  if (f.role === "COMPANION" || f.role === "CUSTOMER") and.push({ role: f.role });
  if (f.status === "BANNED") and.push({ banned: true });
  else if (["PENDING", "APPROVED", "REJECTED", "UNVERIFIED"].includes(f.status)) and.push({ verificationStatus: f.status, banned: false });
  if (f.q) {
    const digits = f.q.replace(/\D/g, "");
    and.push({
      OR: [
        { name: like(f.q) },
        { email: like(f.q) },
        // Phones are stored as 09…; let "+251 91…" and "91…" find them too.
        ...(digits.length >= 4 ? [{ phone: { contains: digits.replace(/^251/, "").replace(/^0/, "") } }] : []),
      ],
    });
  }
  return { AND: and };
}
