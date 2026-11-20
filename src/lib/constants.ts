// Shared constants for categories, areas and languages.

export const CATEGORIES = {
  GUIDE: { minHours: 3, label: "City and culture guide", labelAm: "የከተማ እና የባህል አስጎብኚ", detail: "Piassa, Merkato, museums and old cafés", detailAm: "ፒያሳ፣ መርካቶ፣ ሙዚየሞች" },
  EVENT: { minHours: 3, label: "Event plus-one", labelAm: "የዝግጅት አጋር", detail: "Weddings, work events, concerts", detailAm: "ሠርግ፣ የሥራ ዝግጅት፣ ኮንሰርት" },
  COFFEE: { minHours: 2, label: "Coffee or meal companion", labelAm: "የቡና ወይም የምግብ አጋር", detail: "A coffee ceremony or a meal and easy conversation", detailAm: "ቡና ወይም ምግብ እና ወሬ" },
  ACTIVITY: { minHours: 2, label: "Activity partner", labelAm: "የእንቅስቃሴ አጋር", detail: "Walks, Entoto mornings, gym, football", detailAm: "የእግር ጉዞ፣ እንጦጦ፣ ጂም፣ ኳስ" },
  CONVERSATION: { minHours: 1, label: "Conversation practice", labelAm: "የንግግር ልምምድ", detail: "Practise Amharic or English", detailAm: "አማርኛ ወይም እንግሊዝኛ ልምምድ" },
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

/** Kinds of public place people may add on the map. Homes, hotel rooms and private offices are never allowed. */
export const PLACE_KINDS = {
  CAFE: { label: "Café", labelAm: "ካፌ" },
  RESTAURANT: { label: "Restaurant", labelAm: "ምግብ ቤት" },
  MALL: { label: "Shopping mall", labelAm: "የገበያ ማዕከል" },
  HOTEL_LOBBY: { label: "Hotel lobby or café (public area only)", labelAm: "የሆቴል ሎቢ (ለሕዝብ ክፍት ቦታ ብቻ)" },
  PARK: { label: "Park", labelAm: "መናፈሻ" },
  MUSEUM: { label: "Museum or gallery", labelAm: "ሙዚየም" },
  GYM: { label: "Gym or sports centre", labelAm: "ጂም" },
  CINEMA: { label: "Cinema or theatre", labelAm: "ሲኒማ" },
} as const;
export type PlaceKind = keyof typeof PLACE_KINDS;
export const isPlaceKind = (k: string): k is PlaceKind => k in PLACE_KINDS;
/** How many public places one person may add per day (stops spam). */
export const MAX_PLACES_PER_DAY = 5;

/** Tags companions can show on their profile under "Good to know". */
export const GOOD_TO_KNOW = {
  FIRST_VISIT: { label: "Great with first-time visitors", labelAm: "ለመጀመሪያ ጊዜ ጎብኚዎች ጥሩ" },
  DIASPORA: { label: "Great with diaspora visiting home", labelAm: "ለዲያስፖራ ጎብኚዎች ጥሩ" },
  LEARNERS: { label: "Patient with language learners", labelAm: "ለቋንቋ ተማሪዎች ታጋሽ" },
  OLDER: { label: "Good company for older people", labelAm: "ለአረጋውያን ጥሩ ጓደኛ" },
  PHOTOS: { label: "Happy to take your photos", labelAm: "ፎቶ ማንሳት ደስ ይለኛል" },
  WALKS: { label: "Loves long walks", labelAm: "ረጅም የእግር ጉዞ እወዳለሁ" },
  NON_SMOKER: { label: "Non-smoker", labelAm: "አላጨስም" },
  NO_ALCOHOL: { label: "Doesn't drink alcohol", labelAm: "አልጠጣም" },
} as const;
export type GoodToKnowKey = keyof typeof GOOD_TO_KNOW;
export const GOOD_TO_KNOW_KEYS = Object.keys(GOOD_TO_KNOW) as GoodToKnowKey[];
export const MAX_GALLERY_PHOTOS = 5;
export const MIN_AGE = 18;

/** Age from a birth year (approximate, never more precise than a year), or null. */
export function ageFrom(birthYear: number | null | undefined, now = new Date()): number | null {
  return birthYear ? now.getFullYear() - birthYear : null;
}
