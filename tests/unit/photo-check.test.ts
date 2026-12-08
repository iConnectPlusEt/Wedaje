import { describe, expect, it } from "vitest";
import { photoLooksBlank } from "@/lib/photo-check";

const fill = (n: number, px: (i: number) => [number, number, number]) => {
  const a = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) { const [r, g, b] = px(i); a.set([r, g, b, 255], i * 4); }
  return a;
};

describe("blank photo check", () => {
  it("a nearly black photo is blank", () => {
    expect(photoLooksBlank(fill(576, (i) => [i % 3, i % 2, 1]))).toBe(true);
  });
  it("pure black is blank", () => {
    expect(photoLooksBlank(fill(576, () => [0, 0, 0]))).toBe(true);
  });
  it("one bright flat colour is not treated as blank (the safety team judges those)", () => {
    expect(photoLooksBlank(fill(576, () => [240, 236, 220]))).toBe(false);
  });
  it("a dark photo with a lit face in it is kept", () => {
    expect(photoLooksBlank(fill(576, (i) => (i % 8 === 0 ? [90, 80, 70] : [4, 4, 4])))).toBe(false);
  });
  it("a dark but real scene is kept", () => {
    expect(photoLooksBlank(fill(576, (i) => (i % 5 === 0 ? [120, 110, 100] : [25, 22, 20])))).toBe(false);
  });
  it("an ordinary photo is kept", () => {
    expect(photoLooksBlank(fill(576, (i) => [(i * 7) % 255, (i * 3) % 200, (i * 11) % 180]))).toBe(false);
  });
  it("no pixels at all counts as blank", () => {
    expect(photoLooksBlank(new Uint8ClampedArray(0))).toBe(true);
  });
});
