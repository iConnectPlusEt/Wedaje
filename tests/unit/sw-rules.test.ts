import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CACHE_FIRST, NEVER_CACHE, cacheRule } from "@/lib/sw-rules";

describe("service worker cache rules", () => {
  it("never caches private pages or data", () => {
    for (const p of ["/api/x", "/messages", "/messages/abc", "/bookings/1", "/admin", "/share/tok", "/profile", "/dashboard", "/verify"]) expect(cacheRule(p)).toBe("never");
  });
  it("caches build files and icons", () => {
    expect(cacheRule("/_next/static/chunks/a.js")).toBe("static");
    expect(cacheRule("/icons/192")).toBe("static");
    expect(cacheRule("/companions")).toBe("page");
    expect(cacheRule("/profiles")).toBe("page");
  });
  it("public/sw.js uses the same lists", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    expect(sw).toContain(`const NEVER_CACHE = ${JSON.stringify(NEVER_CACHE).replace(/,/g, ", ")};`);
    expect(sw).toContain(`const CACHE_FIRST = ${JSON.stringify(CACHE_FIRST).replace(/,/g, ", ")};`);
  });
});
