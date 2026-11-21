// Temporary people and venues for verification scripts and live tests. The live site has no demo accounts any more,
// so every test creates its own fixtures (ids start with "fx_") and deletes them afterwards.
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

export const FIXTURE_PASSWORD = "fixture-pass-2026";

const tag = () => randomBytes(4).toString("hex");

export type Fixtures = ReturnType<typeof makeFixtures>;

export function makeFixtures(db: PrismaClient) {
  const userIds: string[] = [];
  const venueIds: string[] = [];

  async function user(opts: { name: string; role?: "CUSTOMER" | "COMPANION" | "ADMIN"; gender?: string; rate?: number; womenOnly?: boolean }) {
    const id = `fx_${tag()}`;
    const email = `${id}@fixture.test`;
    const role = opts.role ?? "CUSTOMER";
    const created = await db.user.create({
      data: {
        id, role, name: opts.name, gender: opts.gender ?? "UNSPECIFIED", email,
        passwordHash: await bcrypt.hash(FIXTURE_PASSWORD, 4), verificationStatus: "APPROVED", trustedContact: "0933000000",
      },
    });
    userIds.push(id);
    if (role === "COMPANION") {
      await db.companionProfile.create({
        data: {
          id: `fxp_${id}`, userId: id, bio: "Fixture companion for automated tests. I like coffee in Bole, museum visits and long walks around Addis.", categories: "COFFEE,CONVERSATION",
          languages: "Amharic,English", areas: "Bole", hourlyRate: opts.rate ?? 600, womenOnly: opts.womenOnly ?? false, avatarHue: 120,
          availabilityConfirmedAt: new Date(),
          slots: { create: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startMin: 8 * 60, endMin: 21 * 60 })) },
        },
      });
    }
    return { ...created, email };
  }

  async function venue(name = "Fixture Café") {
    const id = `fxv_${tag()}`;
    const code = `T${tag().toUpperCase().replace(/[0O1I]/g, "7")}`.slice(0, 6).padEnd(6, "7");
    const v = await db.venue.create({ data: { id, name: `${name} ${id.slice(-4)}`, area: "Bole", address: "Test street", kind: "CAFE", checkinCode: code, safeVenue: true, staffBriefed: true } });
    venueIds.push(id);
    return v;
  }

  /** Deletes everything the fixtures (and the bookings they made) created, children first. */
  async function cleanup(extraUserIds: string[] = []) {
    const users = [...userIds, ...extraUserIds];
    const bookings = (
      await db.booking.findMany({ where: { OR: [{ customerId: { in: users } }, { companionId: { in: users } }, { venueId: { in: venueIds } }] }, select: { id: true } })
    ).map((b) => b.id);
    await db.message.deleteMany({ where: { bookingId: { in: bookings } } });
    await db.safetyAlert.deleteMany({ where: { bookingId: { in: bookings } } });
    await db.meetingLocation.deleteMany({ where: { bookingId: { in: bookings } } });
    await db.report.deleteMany({ where: { bookingId: { in: bookings } } });
    await db.review.deleteMany({ where: { bookingId: { in: bookings } } });
    await db.payment.deleteMany({ where: { bookingId: { in: bookings } } });
    await db.booking.deleteMany({ where: { id: { in: bookings } } });
    await db.auditLog.deleteMany({ where: { actorId: { in: users } } });
    await db.favorite.deleteMany({ where: { OR: [{ userId: { in: users } }, { companionId: { in: users } }] } });
    await db.verification.updateMany({ where: { reviewerId: { in: users } }, data: { reviewerId: null } });
    await db.verification.deleteMany({ where: { userId: { in: users } } });
    await db.companionProfile.deleteMany({ where: { userId: { in: users } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.venue.deleteMany({ where: { id: { in: venueIds } } });
  }

  return { user, venue, cleanup };
}
