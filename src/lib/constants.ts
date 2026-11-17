// Shared constants for categories, areas and languages.

export const CATEGORIES = {
  GUIDE: { minHours: 3, label: "City and culture guide", labelAm: "የከተማ እና የባህል አስጎብኚ" },
  EVENT: { minHours: 3, label: "Event plus-one", labelAm: "የዝግጅት አጋር" },
  COFFEE: { minHours: 2, label: "Coffee or meal companion", labelAm: "የቡና ወይም የምግብ አጋር" },
  ACTIVITY: { minHours: 2, label: "Activity partner", labelAm: "የእንቅስቃሴ አጋር" },
  CONVERSATION: { minHours: 1, label: "Conversation practice", labelAm: "የንግግር ልምምድ" },
} as const;

export type CategoryKey = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as CategoryKey[];

export const AREAS = ["Bole", "Kazanchis", "Piassa", "Sarbet", "CMC", "Megenagna", "Arat Kilo", "Old Airport"] as const;
export const LANGUAGES = ["Amharic", "English", "Afaan Oromo", "Tigrinya", "Arabic", "French"] as const;

export const MAX_HOURS = 8;
export const EARLIEST_START_HOUR = 8; // 8 am Addis time
export const LATEST_END_HOUR = 21; // meetings must end by 9 pm Addis time (launch rule)
export const TIMEZONE = "Africa/Addis_Ababa";

export const REPORT_CATEGORIES = ["SAFETY", "SEXUAL_REQUEST", "NO_SHOW", "RUDE", "PAYMENT", "OTHER"] as const;
export const REPORT_REPLY_MINUTES = 60;
export const MISSED_CHECKIN_GRACE_MINUTES = 15;

export function isCategory(v: string): v is CategoryKey {
  return v in CATEGORIES;
}
