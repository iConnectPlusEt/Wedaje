import { describe, expect, it } from "vitest";
import { bioProblem, birthYearProblem, latestBirthYear, looksLikeGibberish, nameProblem } from "@/lib/profile-rules";

describe("bio checks", () => {
  it.each([
    "asdfghjklq",
    "neuiewfriuwufjebjEFFGBBFUIRUIEAABUQUEFWEBJFB JEUWH WERFOUbjdbfjireufujrgfu",
    "chfgfgjfjgjgyjyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy",
    "Hi I am nice",
    "qwrt zxcv bnm plkj hgfd sdfg wrtp lkjh mnbv",
  ])("refuses %s", (bio) => {
    expect(bioProblem(bio)).not.toBeNull();
  });

  it.each([
    "I love coffee and showing people around Bole.",
    "Tourism graduate who loves Piassa's old cafés, museums and the stories behind them.",
    "ቡና መጠጣት እና ሰዎችን በአዲስ አበባ ማስጎብኘት እወዳለሁ። ታሪክ እና ሙዚየሞች ያስደስቱኛል፣ አብረን እንሂድ።",
    "Strength coach, chess player and Mekdela Amba fan. Happy to train with you at Friendship Park.",
  ])("accepts %s", (bio) => {
    expect(bioProblem(bio)).toBeNull();
  });

  it("does not call ordinary English gibberish", () => {
    expect(looksLikeGibberish("Strengths: patient, thoughtful, rhythm and strict schedules")).toBe(false);
  });
});

describe("name checks", () => {
  it("allows names in any script", () => {
    for (const n of ["Hanna", "ሀና", "Mary-Jane", "O'Neil", "Abebe K."]) expect(nameProblem(n)).toBeNull();
  });
  it("refuses symbols and markup", () => {
    for (const n of ["<b>QA</b>", "a", "Abebe 0911", "@abebe"]) expect(nameProblem(n)).not.toBeNull();
  });
});

describe("birth year", () => {
  const now = new Date("2026-11-21T10:00:00Z");
  it("never lets a 17-year-old through on the year alone", () => {
    expect(latestBirthYear(now)).toBe(2007);
    expect(birthYearProblem("2008", now)).not.toBeNull();
    expect(birthYearProblem("2007", now)).toBeNull();
    expect(birthYearProblem("", now)).toBeNull();
    expect(birthYearProblem("1920", now)).not.toBeNull();
  });
});
