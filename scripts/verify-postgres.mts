// Checks the Postgres path without deploying: starts a local Postgres (Netlify dev database), applies the
// SQL migrations with scripts/apply-migrations.mjs, and runs a booking through the real app code with the Postgres Prisma client.
//   npx prisma generate --schema prisma/schema.postgres.prisma && npx tsx scripts/verify-postgres.mts
//   (afterwards run `npx prisma generate` to switch the local client back to SQLite)
import { NetlifyDB } from "@netlify/database-dev";

async function main() {
  const server = new NetlifyDB();
  const url = await server.start();
  try {
    const { applyMigrations } = await import("./apply-migrations.mjs");
    const first = await applyMigrations(url, undefined, () => {});
    const second = await applyMigrations(url, undefined, () => {});
    console.log(`${first === 2 && second === 0 ? "PASS" : "FAIL"}  migrations apply once and are idempotent (first run ${first}, second run ${second})`);
    if (!(first === 2 && second === 0)) process.exitCode = 1;
    process.env.NETLIFY_DB_URL = url;
    const { db } = await import("../src/lib/db");
    const b = await import("../src/lib/bookings");
    const { parseAddisLocal } = await import("../src/lib/time");

    const check = (label: string, ok: boolean, detail = "") => {
      console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` (${detail})` : ""}`);
      if (!ok) process.exitCode = 1;
    };

    const counts = {
      users: await db.user.count(),
      venues: await db.venue.count(),
      profiles: await db.companionProfile.count(),
    };
    check("demo data loaded", counts.users === 12 && counts.venues === 10 && counts.profiles === 8, JSON.stringify(counts));

    const sara = await db.user.findFirstOrThrow({ where: { email: "sara@wedaj.demo" }, include: { profile: true } });
    const hanna = await db.user.findFirstOrThrow({ where: { phone: "0911000001" }, include: { profile: true } });
    const admin = await db.user.findFirstOrThrow({ where: { role: "ADMIN" }, include: { profile: true } });
    const venue = await db.venue.findFirstOrThrow({ where: { checkinCode: "BUNA21" } });
    const bcrypt = (await import("bcryptjs")).default;
    check("demo password hash works", await bcrypt.compare("wedaj-demo-2026", sara.passwordHash));

    const day = new Date(Date.now() + 3 * 3600_000 + 2 * 86400_000).toISOString().slice(0, 10);
    const booking = await b.requestBooking(sara, { companionId: hanna.id, venueId: venue.id, category: "COFFEE", startAt: parseAddisLocal(`${day}T14:00`)!, hours: 2 });
    check("booking requested", booking.total === 1450, `total ${booking.total}`); // Hanna charges 600/h: 1200 + 50 service + 200 transport
    await b.respondToBooking(hanna, booking.id, true);
    await b.markPaid(booking.id, "MOCK", "ref");
    const paid = await db.payment.findUniqueOrThrow({ where: { bookingId: booking.id } });
    check("payment held", paid.status === "HELD" && paid.amount === booking.total, `${paid.status} ${paid.amount}`);
    await db.message.create({ data: { bookingId: booking.id, senderId: sara.id, text: "See you there" } });
    await b.raiseSos(hanna, booking.id, 9.0192, 38.7525);
    const alert = await db.safetyAlert.findFirstOrThrow({ where: { bookingId: booking.id } });
    check("SOS saved with location", Math.abs((alert.lat ?? 0) - 9.0192) < 1e-6);
    await b.reportBooking(sara, booking.id, "SAFETY", "Test report");
    check("report freezes payment", (await db.payment.findUniqueOrThrow({ where: { bookingId: booking.id } })).status === "FROZEN");
    await b.adminPaymentAction(paid.id, "ADMIN_REFUND");
    check("admin refund", (await db.payment.findUniqueOrThrow({ where: { bookingId: booking.id } })).status === "REFUNDED");
    void admin;
    await db.$disconnect();
  } finally {
    await server.stop();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
