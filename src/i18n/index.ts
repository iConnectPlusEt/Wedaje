import { cookies } from "next/headers";
import { en, type DictKey } from "./en";
import { am } from "./am";

export type Lang = "en" | "am";
export type T = (key: DictKey) => string;

export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get("lang")?.value;
  return v === "am" ? "am" : "en";
}

export function makeT(lang: Lang): T {
  return (key) => (lang === "am" ? am[key] ?? en[key] : en[key]);
}

export async function getT(): Promise<{ t: T; lang: Lang }> {
  const lang = await getLang();
  return { t: makeT(lang), lang };
}

export type { DictKey };
