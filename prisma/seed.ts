// Demo data. Every person and venue here is fictional.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEMO_PASSWORD, venues, companions, customers } from "./demo-data";

const db = new PrismaClient();

// Fuller demo profiles, so the profile and search screens show every section.
const RICH: Record<string, object> = {
  Hanna: {
    headline: "Piassa history lover and coffee guide", birthYear: 1999, occupation: "Tourism graduate",
    favoriteSpots: "Tomoca, National Museum, Piassa cinema", idealMeetup: "A slow coffee ceremony in Piassa, then the old cinema and the best ambasha in town.",
    goodToKnow: "FIRST_VISIT,DIASPORA,PHOTOS", interests: "History, Books",
  },
  Abel: { headline: "Football and Entoto mornings", birthYear: 1994, occupation: "Sports coach", interests: "Football, Hiking", goodToKnow: "WALKS,NON_SMOKER" },
};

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
            ...(RICH[c.name] ?? {}),
            categories: c.categories,
            languages: c.languages,
            areas: c.areas,
            hourlyRate: c.hourlyRate,
            womenOnly: c.womenOnly,
            avatarHue: c.hue,
            // Demo companions are open every day 8 am – 9 pm, confirmed now.
            availabilityConfirmedAt: new Date(),
            slots: { create: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMin: 8 * 60, endMin: 21 * 60 })) },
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
