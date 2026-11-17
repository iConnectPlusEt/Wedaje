import { afterEach, describe, expect, it } from "vitest";
import { paymentsMode, signupNeedsCode } from "@/lib/config";
import { am } from "@/i18n/am";
import { en } from "@/i18n/en";
import { makeT } from "@/i18n";
import { pilotAm, pilotEn } from "@/i18n/pilot";

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
});

describe("paymentsMode", () => {
  it("is off by default on a live site", () => {
    delete process.env.CHAPA_SECRET_KEY; delete process.env.PAYMENTS_MODE; delete process.env.DEMO_MODE;
    expect(paymentsMode()).toBe("off");
  });
  it("is mock in demo mode", () => {
    delete process.env.CHAPA_SECRET_KEY; delete process.env.PAYMENTS_MODE; process.env.DEMO_MODE = "true";
    expect(paymentsMode()).toBe("mock");
  });
  it("uses Chapa when its key is set, and honours a forced mode", () => {
    process.env.CHAPA_SECRET_KEY = "x";
    expect(paymentsMode()).toBe("chapa");
    delete process.env.CHAPA_SECRET_KEY; process.env.PAYMENTS_MODE = "mock";
    expect(paymentsMode()).toBe("mock");
  });
});

describe("signupNeedsCode", () => {
  it("needs a code unless SIGNUP_VERIFICATION=none", () => {
    delete process.env.SIGNUP_VERIFICATION;
    expect(signupNeedsCode()).toBe(true);
    process.env.SIGNUP_VERIFICATION = "none";
    expect(signupNeedsCode()).toBe(false);
  });
});

describe("pilot wording (no payment promises when Wedaj holds no money)", () => {
  it("has an Amharic twin for every English override, and overrides only existing keys", () => {
    expect(Object.keys(pilotAm).sort()).toEqual(Object.keys(pilotEn).sort());
    for (const k of Object.keys(pilotEn)) expect(k in en).toBe(true);
    expect("pilot.banner" in am && "booking.directPay" in am).toBe(true);
  });
  it("replaces the promise strings only in payments-off mode", () => {
    const off = makeT("en", "off");
    const mock = makeT("en", "mock");
    for (const k of Object.keys(pilotEn) as (keyof typeof en)[]) {
      expect(off(k)).toBe(pilotEn[k]);
      expect(mock(k)).toBe(en[k]);
    }
  });
  it("no pilot string promises held money, refunds or guaranteed pay", () => {
    for (const text of [...Object.values(pilotEn), ...Object.values(pilotAm)]) {
      expect(text).not.toMatch(/frozen|escrow|refund|held|still paid|paid in full|ተይዞ|ይመለስ|ሙሉ ክፍያ/i);
    }
  });
});
