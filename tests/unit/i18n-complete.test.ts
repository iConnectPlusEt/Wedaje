import { describe, expect, it } from "vitest";
import { en } from "@/i18n/en";
import { am } from "@/i18n/am";
import { CATEGORIES, GOOD_TO_KNOW } from "@/lib/constants";

describe("Amharic is complete", () => {
  it("every English phrase has an Amharic version", () => {
    const missing = Object.keys(en).filter((k) => !(k in am));
    expect(missing).toEqual([]);
  });
  it("every activity and tag has an Amharic name", () => {
    for (const c of Object.values(CATEGORIES)) expect(c.labelAm && c.detailAm).toBeTruthy();
    for (const g of Object.values(GOOD_TO_KNOW)) expect(g.labelAm).toBeTruthy();
  });
  it("placeholders are kept in both languages", () => {
    for (const [k, v] of Object.entries(en)) {
      const holes = v.match(/\{\w+\}/g) ?? [];
      for (const h of holes) expect(`${k}: ${(am as Record<string, string>)[k]}`).toContain(h);
    }
  });
});

import { CATEGORY_GROUPS, CATEGORY_KEYS } from "@/lib/constants";
describe("activity groups", () => {
  it("every activity is in exactly one group", () => {
    const grouped = CATEGORY_GROUPS.flatMap((g) => g.items);
    expect([...grouped].sort()).toEqual([...CATEGORY_KEYS].sort());
    expect(new Set(grouped).size).toBe(grouped.length);
  });
});
