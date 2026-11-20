import { describe, expect, it } from "vitest";
import { placeProblem } from "@/lib/places";

describe("agreed meeting places", () => {
  it("accepts public places", () => {
    expect(placeProblem("Tomoca Coffee", "Piassa")).toBeNull();
    expect(placeProblem("Edna Mall", "Bole")).toBeNull();
    expect(placeProblem("National Museum", "Arat Kilo")).toBeNull();
  });
  it("refuses private places", () => {
    for (const n of ["My place", "his house", "Hotel room 204", "Bole apartment", "guest house near Bole", "my office"]) {
      expect(placeProblem(n, "Bole")).toMatch(/public places only/);
    }
  });
  it("refuses contact details and bad input", () => {
    expect(placeProblem("Call 0911 223 344", "Bole")).toMatch(/phone numbers or links/);
    expect(placeProblem("ab", "Bole")).toMatch(/at least 3/);
    expect(placeProblem("Kaldi's", "Nowhere")).toMatch(/area/);
  });
});
