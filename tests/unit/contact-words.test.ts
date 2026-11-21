import { describe, expect, it } from "vitest";
import { checkMessage, normaliseForContactCheck } from "@/lib/contact-filter";

describe("phone numbers written in other ways are still blocked", () => {
  it("English number words", () => {
    expect(checkMessage("call me zero nine one one two two three three four four").blocked).toBe(true);
    expect(checkMessage("Zero-Nine-One-One 22 33 44 4").blocked).toBe(true);
  });
  it("Amharic number words", () => {
    expect(checkMessage("ዜሮ ዘጠኝ አንድ አንድ ሁለት ሁለት ሶስት ሶስት አራት አራት").blocked).toBe(true);
  });
  it("emoji, full-width digits and hidden characters", () => {
    expect(checkMessage("0️⃣9️⃣1️⃣1️⃣2️⃣2️⃣3️⃣3️⃣4️⃣4️⃣").blocked).toBe(true);
    expect(checkMessage("０９１１２２３３４４").blocked).toBe(true);
    expect(checkMessage("09​11​22​33​44").blocked).toBe(true);
  });
  it("ordinary sentences with a number word are fine", () => {
    expect(checkMessage("One coffee and two hours at the museum sounds great").blocked).toBe(false);
    expect(checkMessage("Someone said the tone was nine out of ten").blocked).toBe(false);
    expect(normaliseForContactCheck("someone")).toBe("someone");
  });
});
