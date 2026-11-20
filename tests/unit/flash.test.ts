import { describe, expect, it } from "vitest";
import { readFlash, signFlash } from "@/lib/flash";

describe("signed flash messages", () => {
  it("shows a message the server signed", () => {
    expect(readFlash(signFlash("Saved."))).toBe("Saved.");
    expect(readFlash(signFlash("Pick your area. Price ~ 300 ETB"))).toBe("Pick your area. Price ~ 300 ETB");
  });

  it("ignores text someone typed into a link", () => {
    expect(readFlash("Your account is suspended. Call support at 0911000000")).toBeUndefined();
    expect(readFlash("Your account is suspended~abc")).toBeUndefined();
    expect(readFlash(undefined)).toBeUndefined();
    expect(readFlash(["a", "b"])).toBeUndefined();
  });

  it("ignores a signed message that was edited", () => {
    const signed = signFlash("Saved.");
    const sig = signed.slice(signed.lastIndexOf("~"));
    expect(readFlash(`Your account is suspended${sig}`)).toBeUndefined();
  });
});
