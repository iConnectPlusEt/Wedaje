import { describe, expect, it } from "vitest";
import { bioProblem, looksLikeGibberish, profileReady, profileStatus } from "@/lib/profile-quality";

const good = "I grew up in Bole and love showing people the best macchiato spots, the National Museum and Unity Park.";
describe("profile quality", () => {
  it("accepts a real bio", () => expect(bioProblem(good)).toBeNull());
  it("refuses keyboard mashing", () => {
    expect(looksLikeGibberish("asdfghjklq")).toBe(true);
    expect(bioProblem("asdfgh qwerty zxcvbn hello there my friend good times come now please ok")).toBe("gibberish");
    expect(bioProblem("hi hi hi hi hi hi hi hi hi hi hi hi hi hi hi hi hi hi hi hi hi hi")).toBe("gibberish");
    expect(bioProblem("I am niceeeeeee and fun to be with, come have coffee with me in Bole today")).toBe("gibberish");
  });
  it("refuses short bios", () => expect(bioProblem("Hi, I like coffee.")).toBe("short"));
  it("does not reject Amharic", () => {
    const am = "ሰላም! እኔ በቦሌ ነው የምኖረው። ቡና መጠጣት፣ ሙዚየም መጎብኘት እና ከተማዋን ማሳየት እወዳለሁ። አብረን እንዝናና።";
    expect(looksLikeGibberish(am)).toBe(false);
    expect(bioProblem(am)).toBeNull();
  });
  it("needs an approved photo", () => {
    expect(profileReady({ bio: good, hasApprovedPhoto: false })).toBe(false);
    expect(profileReady({ bio: good, hasApprovedPhoto: true })).toBe(true);
  });
  it("gives one status", () => {
    const base = { bio: good, hasApprovedPhoto: true, hasPendingPhoto: false, verification: "APPROVED", available: true };
    expect(profileStatus(base).status).toBe("LIVE");
    expect(profileStatus({ ...base, available: false }).status).toBe("PAUSED");
    expect(profileStatus({ ...base, verification: "PENDING" }).status).toBe("REVIEW");
    // A missing photo or a short bio are tips, not a reason to hide.
    expect(profileStatus({ ...base, hasApprovedPhoto: false, hasPendingPhoto: true }).status).toBe("LIVE");
    expect(profileStatus({ ...base, bio: "asdf" })).toEqual({ status: "LIVE", missing: ["bio"] });
    expect(profileStatus({ ...base, verification: "NONE" }).status).toBe("DRAFT");
  });
});
