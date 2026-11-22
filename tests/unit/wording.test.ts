import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { am } from "@/i18n/am";

// People read "companion" / "አጋር" as dating. The service is a "local friend" / "ወዳጅ".
describe("wording", () => {
  it("no English text says companion", () => {
    expect(Object.entries(en).filter(([, v]) => /\bcompanions?\b/i.test(v)).map(([k]) => k)).toEqual([]);
  });
  it("Amharic uses ወዳጅ, and አጋር only for partner venues", () => {
    const bad = Object.entries(am).filter(([, v]) => v.includes("አጋር") && !/አጋር ቦታ/.test(v)).map(([k]) => k);
    expect(bad).toEqual([]);
  });
});
