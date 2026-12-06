import type { DictKey } from "./en";

// Wording used when Wedaj does not collect money online (PAYMENTS_MODE=off). It replaces every promise about held
// money, refunds or guaranteed payment, which cannot be kept without real payments. Every key here MUST have an Amharic twin.
export const pilotEn: Partial<Record<DictKey, string>> = {
  "home.p3.text": "Anyone can end a meeting at any moment, no questions asked.",
  "home.step2": "Agree the price with your companion. For now you pay them directly at the meeting. Never pay in advance.",
  "home.step5": "Rate each other. Report any problem to the safety team.",
  "booking.leaveNote": "You can leave any time, no explanation needed.",
  "booking.reportNote": "A real person on our safety team reads every report and replies as soon as they can. We take it seriously, and we'll believe you.",
  "home5.price": "From {price} an hour, paid in person",
  "companion.promise": "No fee to join and no brokers. You keep 90% of every meeting. You choose every customer and can leave any meeting at any moment.",
};

export const pilotAm: Partial<Record<DictKey, string>> = {
  "home.p3.text": "ማንኛውም ሰው ቀጠሮውን በማንኛውም ጊዜ ያለ ምንም ጥያቄ ማቋረጥ ይችላል።",
  "home.step2": "ዋጋውን ከአጋርዎ ጋር ይስማሙ። ለጊዜው በቀጠሮው ጊዜ በቀጥታ ይከፍላሉ። በፍጹም በቅድሚያ አይክፈሉ።",
  "home.step5": "እርስ በርሳችሁ ደረጃ ስጡ። ማንኛውንም ችግር ለደህንነት ቡድኑ ሪፖርት ያድርጉ።",
  "booking.leaveNote": "ምክንያት ሳይሰጡ በማንኛውም ጊዜ መውጣት ይችላሉ።",
  "booking.reportNote": "የደህንነት ቡድናችን አባል እያንዳንዱን ሪፖርት ያነባል፣ በተቻለ ፍጥነትም ይመልሳል። በቁም ነገር እንይዘዋለን፤ እናምንዎታለን።",
  "home5.price": "ከ{price} በሰዓት፣ በአካል ይከፈላል",
  "companion.promise": "ለመቀላቀል ክፍያ የለም፣ ደላላ የለም። ከእያንዳንዱ ቀጠሮ 90% የእርስዎ ነው። እያንዳንዱን ደንበኛ እርስዎ ይመርጣሉ፤ ከማንኛውም ቀጠሮ በማንኛውም ጊዜ መውጣት ይችላሉ።",
};
