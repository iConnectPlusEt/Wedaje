import { cookies } from "next/headers";
import { en, type DictKey } from "./en";
import { am } from "./am";
import { pilotAm, pilotEn } from "./pilot";
import { paymentsMode } from "@/lib/config";

export type Lang = "en" | "am";
export type T = (key: DictKey) => string;

export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get("lang")?.value;
  return v === "am" ? "am" : "en";
}

export function makeT(lang: Lang, payments: string = paymentsMode()): T {
  const direct = payments === "off"; // Wedaj does not collect money: use the honest wording
  return (key) => {
    if (lang === "am") return (direct ? pilotAm[key] : undefined) ?? am[key] ?? en[key];
    return (direct ? pilotEn[key] : undefined) ?? en[key];
  };
}

export async function getT(): Promise<{ t: T; lang: Lang }> {
  const lang = await getLang();
  return { t: makeT(lang), lang };
}

export type { DictKey };
