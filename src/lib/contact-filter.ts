// Blocks contact details in chat so people can't move off the platform
// (where escrow, ratings and SOS no longer protect them), and flags risky words for moderators.

export type FilterResult = {
  blocked: boolean;
  flagged: boolean;
  reasons: string[];
};

// Ethiopic digits are rare in chat, but map them anyway.
const ETHIOPIC_DIGITS: Record<string, string> = { "፩": "1", "፪": "2", "፫": "3", "፬": "4", "፭": "5", "፮": "6", "፯": "7", "፰": "8", "፱": "9" };

function normaliseDigits(text: string): string {
  return text.replace(/[፩-፱]/g, (d) => ETHIOPIC_DIGITS[d] ?? d);
}

// A run of digits that may be split by spaces, dashes, dots, slashes or brackets.
const DIGIT_RUN = /\+?\d(?:[\s\-./()]*\d)+/g;

// Number words people use to sneak a phone number past the filter ("zero nine one one…", "ዜሮ ዘጠኝ…").
const NUMBER_WORDS: Record<string, string> = {
  zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9",
  ዜሮ: "0", ዜሮው: "0", አንድ: "1", ሁለት: "2", ሶስት: "3", ሦስት: "3", አራት: "4", አምስት: "5", ስድስት: "6", ሰባት: "7", ስምንት: "8", ዘጠኝ: "9",
};
const SEPARATOR_WORDS = new Set(["and", "then", "dash", "-", "እና"]);

/** Turns emoji, full-width and Ethiopic digits into 0-9 so the digit checks see them. */
function plainDigits(text: string): string {
  return normaliseDigits(text)
    .replace(/([0-9])\uFE0F?\u20E3/g, "$1") // keycap emoji 0️⃣–9️⃣
    .replace(/[\uFF10-\uFF19]/g, (d) => String(d.charCodeAt(0) - 0xff10)); // full-width ０-９
}

/** The longest run of digits written as words and/or digits next to each other. */
function longestSpelledRun(text: string): number {
  const tokens = text.toLowerCase().split(/[\s,.;:!?_/()|*+]+/).filter(Boolean);
  let best = 0;
  let run = 0;
  for (const tok of tokens) {
    if (NUMBER_WORDS[tok]) run += 1;
    else if (/^\d+$/.test(tok)) run += tok.length;
    else if (SEPARATOR_WORDS.has(tok)) continue;
    else run = 0;
    best = Math.max(best, run);
  }
  return best;
}

function hasPhoneNumber(text: string): boolean {
  const plain = plainDigits(text);
  const runs = plain.match(DIGIT_RUN) ?? [];
  // Ethiopian mobiles: 09xxxxxxxx / 07xxxxxxxx (10 digits), 2519xxxxxxxx, or 9xxxxxxxx (9 digits).
  if (runs.some((run) => run.replace(/\D/g, "").length >= 9)) return true;
  // Spelled out: 9 or more number words (or words mixed with digits) in a row.
  return longestSpelledRun(plain) >= 9;
}

const HANDLE = /(^|[\s(])@[a-z0-9_.]{3,}/i;
const LINK = /(https?:\/\/|www\.|t\.me\/?|telegram\.(me|org)|wa\.me|whatsapp|instagram\.com|facebook\.com|tiktok\.com|\b[a-z0-9-]+\.(com|et|net|org|me|io|app)\b)/i;
const EMAIL = /[a-z0-9._%+-]+\s*(@|\(at\)|\[at\])\s*[a-z0-9.-]+\s*(\.|\(dot\)|\[dot\])\s*[a-z]{2,}/i;
const APPS = "telegram|whatsapp|imo|viber|signal|snapchat|insta|instagram|facebook|fb|tiktok";
const ASKS = "me|my|add|dm|text|call|message|msg|chat|find|reach|contact|follow";
const CONTACT_APPS = new RegExp(`\\b(${APPS})\\b.*\\b(${ASKS})\\b|\\b(${ASKS})\\b.*\\b(${APPS})\\b`, "i");
// "abebe at gmail dot com" style addresses.
const SPELLED_EMAIL = /\b[a-z0-9._-]+\s+at\s+(gmail|yahoo|hotmail|outlook|icloud|proton(mail)?)\s*(dot|\.)\s*[a-z]{2,}/i;

// Words that don't block a message but put it in front of a moderator.
const FLAG_WORDS = [
  "sex", "sexy", "hotel room", "my room", "your room", "overnight", "spend the night", "extra service", "extras",
  "massage", "kiss", "my place", "your place", "home alone", "naked", "nude",
  "ወሲብ", "ሆቴል ክፍል", "አልጋ", "ማደር",
];

export function checkMessage(text: string): FilterResult {
  const reasons: string[] = [];
  if (hasPhoneNumber(text)) reasons.push("phone number");
  if (EMAIL.test(text) || SPELLED_EMAIL.test(text)) reasons.push("email address");
  if (HANDLE.test(text)) reasons.push("social media handle");
  if (LINK.test(text)) reasons.push("link");
  if (CONTACT_APPS.test(text)) reasons.push("request to move to another app");
  const lower = text.toLowerCase();
  const flagged = FLAG_WORDS.some((w) => lower.includes(w));
  return { blocked: reasons.length > 0, flagged, reasons };
}
