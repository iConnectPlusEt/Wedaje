import { describe, expect, it } from "vitest";
import { peopleWhere } from "@/lib/people";

const and = (f: Parameters<typeof peopleWhere>[0]) => (peopleWhere(f).AND as object[]);

describe("People page filters", () => {
  it("never lists admin accounts", () => {
    expect(and({ q: "", role: "all", status: "all" })).toEqual([{ role: { not: "ADMIN" } }]);
  });
  it("filters by role and by approval status, keeping banned people apart", () => {
    expect(and({ q: "", role: "COMPANION", status: "PENDING" })).toContainEqual({ role: "COMPANION" });
    expect(and({ q: "", role: "all", status: "PENDING" })).toContainEqual({ verificationStatus: "PENDING", banned: false });
    expect(and({ q: "", role: "all", status: "BANNED" })).toContainEqual({ banned: true });
  });
  it("ignores roles and statuses it does not know", () => {
    expect(and({ q: "", role: "ADMIN", status: "WHATEVER" })).toHaveLength(1);
  });
  it("finds a phone typed with the country code or a leading 0", () => {
    const or0 = (and({ q: "0911000001", role: "all", status: "all" })[1] as { OR: object[] }).OR;
    expect(or0).toContainEqual({ phone: { contains: "911000001" } });
    const or = (and({ q: "+251 911 000 001", role: "all", status: "all" })[1] as { OR: object[] }).OR;
    expect(or).toContainEqual({ phone: { contains: "911000001" } });
  });
});
