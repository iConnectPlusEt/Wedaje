// Demo data. Every person and venue here is fictional.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();
export const DEMO_PASSWORD = "wedaj-demo-2026";

const venues = [
  { name: "Buna Bet Bole", area: "Bole", address: "Bole Road, near Edna Mall", kind: "CAFE", checkinCode: "BUNA21" },
  { name: "Kazanchis Coffee House", area: "Kazanchis", address: "Kazanchis, off Africa Avenue", kind: "CAFE", checkinCode: "KAZA34" },
  { name: "Piassa Heritage Café", area: "Piassa", address: "Piassa, Churchill Avenue", kind: "CAFE", checkinCode: "PIAS56" },
  { name: "Sarbet Garden Café", area: "Sarbet", address: "Sarbet roundabout", kind: "CAFE", checkinCode: "SARB78" },
  { name: "Megenagna City Mall food court", area: "Megenagna", address: "Megenagna square", kind: "MALL", checkinCode: "MEGE90" },
  { name: "Bole Fitness Club", area: "Bole", address: "Bole Atlas", kind: "GYM", checkinCode: "BFIT12" },
  { name: "Arat Kilo Book Café", area: "Arat Kilo", address: "Near Addis Ababa University", kind: "CAFE", checkinCode: "ARAT43" },
  { name: "CMC Family Lounge", area: "CMC", address: "CMC Road", kind: "CAFE", checkinCode: "CMCL65" },
  { name: "Old Airport Tea Room", area: "Old Airport", address: "Old Airport, near the roundabout", kind: "CAFE", checkinCode: "OLDA87" },
  { name: "Unity Park visitor café (demo, not a partner yet)", area: "Arat Kilo", address: "Menelik II Avenue", kind: "PARK", checkinCode: "UNIT09", safeVenue: false },
];

const companions = [
  { name: "Hanna", gender: "FEMALE", phone: "0911000001", bio: "Tourism graduate who loves showing visitors Piassa's old cafés and the Merkato spice lanes. Happy to explain coffee ceremonies and help with Amharic phrases.", categories: "GUIDE,COFFEE,CONVERSATION", languages: "Amharic,English", areas: "Piassa,Arat Kilo,Kazanchis", hourlyRate: 600, womenOnly: false, hue: 18 },
  { name: "Dawit", gender: "MALE", phone: "0911000002", bio: "Runner and hiker. I go up Entoto most weekends and know the best trails, plus a good post-hike breakfast spot.", categories: "ACTIVITY,GUIDE", languages: "Amharic,English,Afaan Oromo", areas: "Bole,CMC,Megenagna", hourlyRate: 500, womenOnly: false, hue: 140 },
  { name: "Meron", gender: "FEMALE", phone: "0911000003", bio: "English teacher. If you want to practise English (or learn Amharic) over macchiato, I'm patient and fun.", categories: "CONVERSATION,COFFEE", languages: "Amharic,English", areas: "Sarbet,Bole", hourlyRate: 450, womenOnly: true, hue: 300 },
  { name: "Yonas", gender: "MALE", phone: "0911000004", bio: "Event planner by day. A respectful, well-dressed plus-one for weddings, graduations and holiday dinners.", categories: "EVENT,COFFEE", languages: "Amharic,English,Tigrinya", areas: "Bole,Kazanchis,Old Airport", hourlyRate: 700, womenOnly: false, hue: 220 },
  { name: "Selam", gender: "FEMALE", phone: "0911000005", bio: "Art student. I can take you to galleries, the National Museum to meet Lucy, and the best traditional food in town.", categories: "GUIDE,COFFEE", languages: "Amharic,English,French", areas: "Arat Kilo,Piassa", hourlyRate: 650, womenOnly: false, hue: 45 },
  { name: "Kidus", gender: "MALE", phone: "0911000006", bio: "Football fan and gym regular. Looking for a training partner or someone to watch the derby with.", categories: "ACTIVITY,COFFEE", languages: "Amharic,English", areas: "CMC,Megenagna", hourlyRate: 400, womenOnly: false, hue: 190 },
  { name: "Liya", gender: "FEMALE", phone: "0911000007", bio: "Diaspora returnee (grew up in Toronto). I help other diaspora visitors reconnect with the city, the language and the food.", categories: "GUIDE,CONVERSATION,EVENT", languages: "Amharic,English", areas: "Bole,Sarbet,Kazanchis", hourlyRate: 800, womenOnly: false, hue: 330 },
  { name: "Abel", gender: "MALE", phone: "0911000008", bio: "Software developer and board-game collector. Coffee, chess or a calm conversation after work.", categories: "COFFEE,CONVERSATION,ACTIVITY", languages: "Amharic,English,Afaan Oromo", areas: "Bole,Old Airport", hourlyRate: 450, womenOnly: false, hue: 260 },
];

const customers = [
  { name: "Sara", gender: "FEMALE", email: "sara@wedaj.demo", trustedContact: "0922000001" },
  { name: "Michael", gender: "MALE", email: "michael@wedaj.demo", trustedContact: "0922000002" },
  { name: "Tsion", gender: "FEMALE", email: "tsion@wedaj.demo", trustedContact: "0922000003" },
];

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await db.user.create({
    data: { name: "Safety team", role: "ADMIN", email: "admin@wedaj.demo", passwordHash, verificationStatus: "APPROVED", gender: "UNSPECIFIED" },
  });

  for (const v of venues) {
    await db.venue.create({ data: { ...v, safeVenue: v.safeVenue ?? true, staffBriefed: v.safeVenue ?? true } });
  }

  for (const c of companions) {
    await db.user.create({
      data: {
        name: c.name,
        gender: c.gender,
        phone: c.phone,
        role: "COMPANION",
        passwordHash,
        verificationStatus: "APPROVED",
        trustedContact: "0933000000",
        profile: {
          create: {
            bio: c.bio,
            categories: c.categories,
            languages: c.languages,
            areas: c.areas,
            hourlyRate: c.hourlyRate,
            womenOnly: c.womenOnly,
            avatarHue: c.hue,
          },
        },
        verifications: { create: { status: "APPROVED", idType: "FAYDA", reviewedAt: new Date(), note: "Demo seed" } },
      },
    });
  }

  for (const c of customers) {
    await db.user.create({
      data: { ...c, role: "CUSTOMER", passwordHash, verificationStatus: "APPROVED", verifications: { create: { status: "APPROVED", reviewedAt: new Date(), note: "Demo seed" } } },
    });
  }

  console.log(`Seeded ${venues.length} venues, ${companions.length} companions, ${customers.length} customers and 1 admin.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
