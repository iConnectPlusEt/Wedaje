// Shared constants for categories, areas and languages.

export const CATEGORIES = {
  COFFEE: { minHours: 1, icon: "☕", label: "Coffee and conversation", labelAm: "ቡና እና ወሬ", detail: "A coffee ceremony and easy conversation", detailAm: "የቡና ሥነ ሥርዓት እና ቀላል ወሬ" },
  FOOD: { minHours: 2, icon: "🍲", label: "Food and restaurants", labelAm: "ምግብ እና ምግብ ቤቶች", detail: "Try injera, kitfo and the best local spots", detailAm: "እንጀራ፣ ክትፎ እና ምርጥ የአካባቢ ቦታዎች" },
  GUIDE: { minHours: 3, icon: "🗺️", label: "City and culture guide", labelAm: "የከተማ እና የባህል አስጎብኚ", detail: "Piassa, Merkato, museums and old cafés", detailAm: "ፒያሳ፣ መርካቶ፣ ሙዚየሞች እና የድሮ ካፌዎች" },
  MUSEUM: { minHours: 2, icon: "🏛️", label: "Museums and art", labelAm: "ሙዚየሞች እና ጥበብ", detail: "National Museum, galleries and exhibitions", detailAm: "ብሔራዊ ሙዚየም፣ ጋለሪዎች እና ኤግዚቢሽኖች" },
  SHOPPING: { minHours: 2, icon: "🛍️", label: "Shopping help", labelAm: "የገበያ እገዛ", detail: "Merkato, Shiro Meda, fair prices", detailAm: "መርካቶ፣ ሽሮ ሜዳ፣ ትክክለኛ ዋጋ" },
  EVENT: { minHours: 3, icon: "🎉", label: "Event plus-one", labelAm: "የዝግጅት አጋር", detail: "Weddings, work events, concerts", detailAm: "ሠርግ፣ የሥራ ዝግጅት፣ ኮንሰርት" },
  FESTIVAL: { minHours: 3, icon: "✨", label: "Holidays and festivals", labelAm: "በዓላት", detail: "Meskel, Timket, Christmas and Eid in the city", detailAm: "መስቀል፣ ጥምቀት፣ ገና እና ኢድ በከተማው" },
  CINEMA: { minHours: 2, icon: "🎬", label: "Cinema and shows", labelAm: "ሲኒማ እና ትርኢቶች", detail: "Films, theatre, comedy and live music", detailAm: "ፊልም፣ ቲያትር፣ ኮሜዲ እና ሙዚቃ" },
  ACTIVITY: { minHours: 2, icon: "🥾", label: "Walks and hikes", labelAm: "የእግር ጉዞ", detail: "Entoto mornings, parks and city walks", detailAm: "እንጦጦ፣ መናፈሻዎች እና የከተማ የእግር ጉዞ" },
  FITNESS: { minHours: 1, icon: "🏃", label: "Gym and running buddy", labelAm: "የጂም እና የሩጫ ጓደኛ", detail: "Train together, football, table tennis", detailAm: "አብሮ ስፖርት፣ ኳስ፣ ፒንግፖንግ" },
  GAMES: { minHours: 1, icon: "♟️", label: "Games", labelAm: "ጨዋታዎች", detail: "Chess, cards, board games and table tennis", detailAm: "ቼዝ፣ ካርታ፣ የሰሌዳ ጨዋታዎች እና ፒንግፖንግ" },
  PHOTO: { minHours: 2, icon: "📷", label: "Photo walk", labelAm: "የፎቶ ጉዞ", detail: "Explore and take great photos of Addis", detailAm: "አዲስ አበባን እየጎበኙ ምርጥ ፎቶ ማንሳት" },
  CONVERSATION: { minHours: 1, icon: "🗣️", label: "Language practice", labelAm: "የቋንቋ ልምምድ", detail: "Practise Amharic, English or another language", detailAm: "አማርኛ፣ እንግሊዝኛ ወይም ሌላ ቋንቋ ልምምድ" },
  STUDY: { minHours: 1, icon: "📚", label: "Study buddy", labelAm: "የጥናት ጓደኛ", detail: "Study together at a library or café", detailAm: "በቤተ መጻሕፍት ወይም ካፌ አብሮ ማጥናት" },
  SKILL: { minHours: 2, icon: "🎨", label: "Learn a skill", labelAm: "ክህሎት ይማሩ", detail: "Music, art, dance or a cooking class together", detailAm: "ሙዚቃ፣ ሥዕል፣ ዳንስ ወይም የምግብ ማብሰል ትምህርት" },
  TECH: { minHours: 1, icon: "📱", label: "Phone and tech help", labelAm: "የስልክ እና የቴክኖሎጂ እገዛ", detail: "Set up a phone, Telebirr, apps, at a café", detailAm: "ስልክ፣ ቴሌብር፣ መተግበሪያዎች ማዘጋጀት፣ በካፌ" },
  NEWCOMER: { minHours: 2, icon: "🧭", label: "New in Addis help", labelAm: "ለአዲስ መጪዎች እገዛ", detail: "SIM card, taxis, neighbourhoods, first days", detailAm: "ሲም ካርድ፣ ታክሲ፣ ሰፈሮች፣ የመጀመሪያ ቀናት" },
  AIRPORT: { minHours: 1, icon: "✈️", label: "Airport welcome", labelAm: "የአውሮፕላን ማረፊያ አቀባበል", detail: "A friendly face in the arrivals hall", detailAm: "በመድረሻ አዳራሽ ደስ የሚል አቀባበል" },
  CLINIC: { minHours: 2, icon: "🏥", label: "Clinic or hospital visit", labelAm: "የክሊኒክ ወይም የሆስፒታል ጉብኝት", detail: "Someone to go with you and wait with you", detailAm: "አብሮዎት የሚሄድ እና የሚጠብቅ ሰው" },
  ERRANDS: { minHours: 2, icon: "📋", label: "Errands and offices", labelAm: "ጉዳዮች እና ቢሮዎች", detail: "Company in queues at banks and offices", detailAm: "በባንክ እና በቢሮ ሰልፍ አብሮ መሆን" },
  ELDER: { minHours: 2, icon: "🤝", label: "Company for older parents", labelAm: "ለአረጋውያን ወላጆች ጓደኝነት", detail: "Coffee or a park walk with your parents, for families abroad", detailAm: "ከወላጆችዎ ጋር ቡና ወይም የእግር ጉዞ፣ ለውጭ ላሉ ቤተሰቦች" },
} as const;

export type CategoryKey = keyof typeof CATEGORIES;

/** Activities grouped for browsing. Every activity takes place in public places. */
export const CATEGORY_GROUPS: { key: string; label: string; labelAm: string; icon: string; items: CategoryKey[] }[] = [
  { key: "social", label: "Social", labelAm: "ማኅበራዊ", icon: "☕", items: ["COFFEE", "FOOD", "CINEMA", "GAMES", "EVENT", "FESTIVAL"] },
  { key: "explore", label: "Explore Addis", labelAm: "አዲስ አበባን ያስሱ", icon: "🗺️", items: ["GUIDE", "MUSEUM", "PHOTO", "SHOPPING"] },
  { key: "learn", label: "Learn", labelAm: "ይማሩ", icon: "📚", items: ["CONVERSATION", "STUDY", "SKILL", "TECH"] },
  { key: "active", label: "Active", labelAm: "ንቁ", icon: "🥾", items: ["ACTIVITY", "FITNESS"] },
  { key: "care", label: "Help and care", labelAm: "እገዛ እና እንክብካቤ", icon: "🤝", items: ["NEWCOMER", "AIRPORT", "CLINIC", "ERRANDS", "ELDER"] },
];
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

/** Exact age in whole years on `now` (a birthday counts from that day). */
export function ageOn(birthDate: Date, now = new Date()): number {
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
  const m = now.getUTCMonth() - birthDate.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < birthDate.getUTCDate())) age--;
  return age;
}

/** Parses a YYYY-MM-DD date of birth and checks the person is 18 to 90 today. Returns the date or an error message. */
export function parseBirthDate(raw: string, now = new Date()): { date: Date } | { error: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
  const date = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  if (!date || Number.isNaN(date.getTime()) || date.getUTCDate() !== +m![3]) return { error: "Enter your date of birth." };
  const age = ageOn(date, now);
  if (age < MIN_AGE) return { error: `You must be ${MIN_AGE} or older to use Wedaj.` };
  if (age > 90) return { error: "Check your date of birth." };
  return { date };
}

/** The latest date of birth allowed today, as YYYY-MM-DD (for the date picker's max). */
export function latestBirthDate(now = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear() - MIN_AGE, now.getUTCMonth(), now.getUTCDate()));
  return d.toISOString().slice(0, 10);
}

/** First names: letters (any script, including Ge'ez), spaces, hyphens and apostrophes. */
export function validName(name: string): boolean {
  return /^[\p{L}\p{M}][\p{L}\p{M} '’-]{1,39}$/u.test(name.trim());
}
