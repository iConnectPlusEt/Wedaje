import { describe, expect, it } from "vitest";
import { checkMessage } from "@/lib/contact-filter";

describe("checkMessage", () => {
  it.each([
    "call me 0911234567",
    "my number is 09 11 23 45 67",
    "+251 911 234 567",
    "251-911-234-567",
    "0712 345 678",
    "911.234.567",
    "text me on ፱፩፩፪፫፬፭፮፯",
    "zero nine one one two two three three four four",
    "my number: Zero, nine, one, one, 22 33 44 then 5",
    "09 one one two two three three four",
    "ዜሮ ዘጠኝ አንድ አንድ ሁለት ሁለት ሦስት ሦስት አራት አራት",
    "0️⃣9️⃣1️⃣1️⃣2️⃣2️⃣3️⃣3️⃣4️⃣4️⃣",
    "０９１１２２３３４４",
  ])("blocks phone number: %s", (text) => {
    const r = checkMessage(text);
    expect(r.blocked).toBe(true);
    expect(r.reasons).toContain("phone number");
  });

  it.each([
    ["add me @abebe_k", "social media handle"],
    ["t.me/abebe", "link"],
    ["https://example.com", "link"],
    ["abebe at gmail dot com", "email address"],
    ["abebe@gmail.com", "email address"],
    ["message me on telegram", "request to move to another app"],
  ])("blocks contact details: %s", (text, reason) => {
    const r = checkMessage(text);
    expect(r.blocked).toBe(true);
    expect(r.reasons).toContain(reason);
  });

  it("allows normal planning messages, times and prices", () => {
    for (const text of [
      "See you at Tomoca at 3:30, I'll wear a green scarf",
      "The booking is 2 hours, around 1,000 birr",
      "ሰላም! ነገ በ10 ሰዓት እንገናኝ",
      "We could visit the National Museum on 12/05",
      "one or two hours, maybe three if we walk to Piassa",
      "I speak two languages and have one brother",
    ]) {
      expect(checkMessage(text)).toMatchObject({ blocked: false });
    }
  });

  it("flags risky words for moderators without blocking", () => {
    const r = checkMessage("can we go to your hotel room after");
    expect(r.blocked).toBe(false);
    expect(r.flagged).toBe(true);
  });

  it("does not flag innocent words containing risky substrings", () => {
    expect(checkMessage("nobody else is coming, just us at the cafe").flagged).toBe(false);
  });
});
