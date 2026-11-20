import { describe, expect, it } from "vitest";
import { isAdmin, normalizePhone } from "@/lib/admin-access";

describe("who gets the safety-team pages", () => {
  const env = "Philip@Example.com, +251 911 22 33 44";
  it("the claimed admin account", () => expect(isAdmin({ role: "ADMIN" }, "")).toBe(true));
  it("a listed email, any letter case", () => expect(isAdmin({ role: "COMPANION", email: "philip@example.COM" }, env)).toBe(true));
  it("a listed phone in any format", () => {
    expect(normalizePhone("+251 911 22 33 44")).toBe("0911223344");
    expect(isAdmin({ role: "CUSTOMER", phone: "0911223344" }, env)).toBe(true);
  });
  it("everyone else", () => {
    expect(isAdmin({ role: "COMPANION", email: "someone@else.com", phone: "0911000000" }, env)).toBe(false);
    expect(isAdmin({ role: "COMPANION", email: "philip@example.com" }, "")).toBe(false);
    expect(isAdmin(null, env)).toBe(false);
  });
});
