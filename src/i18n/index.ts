import { cookies } from "next/headers";
import { en, type DictKey } from "./en";
import { am } from "./am";
import { pilotAm, pilotEn } from "./pilot";
import { paymentsMode } from "@/lib/config";

// Wording for the live, manual CBE flow: customers pay Wedaj before the meeting,
// then companions request a payout after the meeting is complete.
const cbeEn: Partial<Record<DictKey, string>> = {
  "home.step2": "After your booking is accepted, transfer the agreed total to Wedaj by CBE before the meeting.",
  "booking.endConfirm": "Finish the meeting now? The timer and live location sharing will stop, and you can leave a private review next. Your companion can request their payout after the meeting.",
  "booking.timeBillingNote": "The clock starts when both of you check in. The final amount is based on the time counted; the companion requests payout after the meeting.",
  "msg.banner": "After your booking is accepted, transfer the agreed total to Wedaj’s CBE account using the booking page. Wait for Wedaj to confirm it before the meeting. After the meeting, your companion can request a payout. Never send money directly to a person or share your PIN or codes. Wedaj staff will never ask for them in chat.",
  "price.note": "Meet in an agreed public place. After the companion accepts, pay Wedaj by CBE using the booking page before you meet. The companion can request a payout after the meeting is complete.",
  "simple.how3t": "Transfer to Wedaj by CBE from your accepted booking, before you meet. Your companion can request a payout after the meeting.",
  "story.step5": "They say goodbye. Wedaj confirms the customer’s CBE payment, and the companion requests a payout after the meeting.",
};

const cbeAm: Partial<Record<DictKey, string>> = {
  "home.step2": "ቀጠሮዎ ከተቀበለ በኋላ፣ ከመገናኘታችሁ በፊት የተስማማችሁበትን ጠቅላላ ክፍያ በCBE ወደ ወዳጅ ያስተላልፉ።",
  "booking.endConfirm": "ቀጠሮውን አሁን ያጠናቅቁ? ቆጣሪውና የቀጥታ አካባቢ መጋራቱ ይቆማሉ፤ ቀጥሎም በግል ግምገማ መስጠት ይችላሉ። አጋርዎ ቀጠሮው ከተጠናቀቀ በኋላ ክፍያ ሊጠይቅ ይችላል።",
  "booking.timeBillingNote": "ሁለታችሁም ስትመዘገቡ ሰዓቱ ይጀምራል። የመጨረሻው ዋጋ በተቆጠረው ጊዜ ይመሰረታል፤ አጋሩ ቀጠሮው ሲያልቅ ክፍያ ይጠይቃል።",
  "msg.banner": "ቀጠሮዎ ከተቀበለ በኋላ፣ በቀጠሮው ገጽ ላይ ያለውን መመሪያ ተከትለው የተስማማችሁበትን ጠቅላላ ክፍያ በCBE ወደ ወዳጅ ያስተላልፉ። ከመገናኘታችሁ በፊት ወዳጅ እስኪያረጋግጥ ይጠብቁ። ቀጠሮው ከተጠናቀቀ በኋላ አጋርዎ ክፍያ ሊጠይቅ ይችላል። በቀጥታ ለሰው ገንዘብ አይላኩ፣ PIN ወይም ኮድም አያጋሩ።",
  "price.note": "በተስማማችሁበት ሕዝብ በሚበዛበት ቦታ ይገናኙ። አጋሩ ከተቀበለ በኋላ፣ ከመገናኘታችሁ በፊት በቀጠሮው ገጽ በኩል ለወዳጅ በCBE ይክፈሉ። ቀጠሮው ሲጠናቀቅ አጋሩ ክፍያ ሊጠይቅ ይችላል።",
  "simple.how3t": "ቀጠሮው ከተቀበለ በኋላ፣ ከመገናኘታችሁ በፊት ለወዳጅ በCBE ይክፈሉ። ቀጠሮው ሲጠናቀቅ አጋርዎ ክፍያ ሊጠይቅ ይችላል።",
  "story.step5": "ተሰነባበቱ። ወዳጅ የደንበኛውን የCBE ክፍያ ያረጋግጣል፤ አጋሩም ቀጠሮው ከተጠናቀቀ በኋላ ክፍያ ይጠይቃል።",
};

export type Lang = "en" | "am";
export type T = (key: DictKey) => string;

export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get("lang")?.value;
  return v === "am" ? "am" : "en";
}

export function makeT(lang: Lang, payments: string = paymentsMode()): T {
  const direct = payments === "off"; // Wedaj does not collect money: use the honest wording
  return (key) => {
    if (payments === "cbe") return (lang === "am" ? cbeAm[key] : cbeEn[key]) ?? (lang === "am" ? am[key] ?? en[key] : en[key]);
    if (lang === "am") return (direct ? pilotAm[key] : undefined) ?? am[key] ?? en[key];
    return (direct ? pilotEn[key] : undefined) ?? en[key];
  };
}

export async function getT(): Promise<{ t: T; lang: Lang }> {
  const lang = await getLang();
  return { t: makeT(lang), lang };
}

export type { DictKey };
