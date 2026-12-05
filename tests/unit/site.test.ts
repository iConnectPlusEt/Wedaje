import { describe, expect, it } from "vitest";
import { DEFAULT_SITE, siteUrl, siteUrlIsKnown } from "@/lib/site";

describe("siteUrl", () => {
  it("prefers SITE_URL, then Netlify's URL, then Vercel's production host", () => {
    expect(siteUrl({ SITE_URL: "https://wedaj.et/", URL: "https://wedaj.netlify.app", VERCEL_PROJECT_PRODUCTION_URL: "wedaj.vercel.app" })).toBe("https://wedaj.et");
    expect(siteUrl({ URL: "https://wedaj.netlify.app" })).toBe("https://wedaj.netlify.app");
    expect(siteUrl({ VERCEL_PROJECT_PRODUCTION_URL: "wedaj.vercel.app" })).toBe("https://wedaj.vercel.app");
  });
  it("falls back to the default and says the host gave no address", () => {
    expect(siteUrl({})).toBe(DEFAULT_SITE);
    expect(siteUrlIsKnown({})).toBe(false);
    expect(siteUrlIsKnown({ VERCEL_PROJECT_PRODUCTION_URL: "wedaj.vercel.app" })).toBe(true);
  });
});
