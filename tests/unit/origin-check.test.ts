import { describe, expect, it } from "vitest";
import { crossSiteBlocked } from "@/lib/origin-check";

describe("forms can only be sent from Wedaj itself", () => {
  it("allows same-site posts and normal page loads", () => {
    expect(crossSiteBlocked("POST", "https://wedaj.netlify.app", "wedaj.netlify.app")).toBe(false);
    expect(crossSiteBlocked("GET", "https://evil.example", "wedaj.netlify.app")).toBe(false);
    expect(crossSiteBlocked("POST", null, "wedaj.netlify.app")).toBe(false);
  });
  it("blocks other sites and the Origin: null trick", () => {
    expect(crossSiteBlocked("POST", "https://evil.example", "wedaj.netlify.app")).toBe(true);
    expect(crossSiteBlocked("POST", "null", "wedaj.netlify.app")).toBe(true);
    expect(crossSiteBlocked("POST", "not a url", "wedaj.netlify.app")).toBe(true);
  });
});
