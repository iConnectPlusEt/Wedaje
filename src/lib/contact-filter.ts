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

function hasPhoneNumber(text: string): boolean {
  const runs = normaliseDigits(text).match(DIGIT_RUN) ?? [];
  return runs.some((run) => {
    const digits = run.replace(/\D/g, "");
    // Ethiopian mobiles: 09xxxxxxxx / 07xxxxxxxx (10 digits), 2519xxxxxxxx, or 9xxxxxxxx (9 digits).
    if (digits.length >= 9) return true;
    return false;
  });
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
