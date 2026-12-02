import { describe, expect, it } from "vitest";
import { groupWeek } from "@/lib/availability";

const slot = (weekday: number, from: number, to: number) => ({ weekday, startMin: from * 60, endMin: to * 60 });

describe("groupWeek", () => {
  it("the same times every day become one row, Monday to Sunday", () => {
    expect(groupWeek([0, 1, 2, 3, 4, 5, 6].map((d) => slot(d, 8, 21)))).toEqual([{ from: 1, to: 0, times: "8:00–21:00" }]);
  });

  it("weekdays and weekend split, closed days kept", () => {
    const g = groupWeek([...[1, 2, 3, 4, 5].map((d) => slot(d, 17, 21)), slot(6, 9, 18)]);
    expect(g).toEqual([
      { from: 1, to: 5, times: "17:00–21:00" },
      { from: 6, to: 6, times: "9:00–18:00" },
      { from: 0, to: 0, times: "" },
    ]);
  });

  it("several times on one day are sorted", () => {
    expect(groupWeek([slot(1, 18, 20), slot(1, 9, 12)])[0].times).toBe("9:00–12:00, 18:00–20:00");
  });
});
