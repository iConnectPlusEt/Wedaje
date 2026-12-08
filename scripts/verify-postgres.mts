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
    // Every .sql file in db/migrations runs once on an empty database, and none runs again.
    const { readdirSync } = await import("node:fs");
    const expected = readdirSync(new URL("../db/migrations", import.meta.url)).filter((f) => f.endsWith(".sql")).length;
    const first = await applyMigrations(url, undefined, () => {});
    const second = await applyMigrations(url, undefined, () => {});
    console.log(`${first === expected && second === 0 ? "PASS" : "FAIL"}  migrations apply once and are idempotent (first run ${first}, second run ${second})`);
    if (!(first === expected && second === 0)) process.exitCode = 1;
    process.env.NETLIFY_DB_URL = url;
    const { db } = await import("../src/lib/db");
    const b = await import("../src/lib/bookings");
    const { parseAddisLocal } = await import("../src/lib/time");
    const { makeFixtures } = await import("../tests/support/fixtures");

    const check = (label: string, ok: boolean, detail = "") => {
      console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` (${detail})` : ""}`);
      if (!ok) process.exitCode = 1;
    };

    const counts = { users: await db.user.count(), venues: await db.venue.count(), profiles: await db.companionProfile.count() };
    check("demo data removed (empty database)", counts.users === 0 && counts.venues === 0 && counts.profiles === 0, JSON.stringify(counts));

    const fx = makeFixtures(db);
    const sara = await fx.user({ name: "Sara" });
    const hanna = await fx.user({ name: "Hanna", role: "COMPANION", rate: 600 });
    const hannaFull = await db.user.findUniqueOrThrow({ where: { id: hanna.id }, include: { profile: true } });
    const saraFull = await db.user.findUniqueOrThrow({ where: { id: sara.id }, include: { profile: true } });
    const venue = await fx.venue();
    const day = new Date(Date.now() + 3 * 3600_000 + 2 * 86400_000).toISOString().slice(0, 10);
    const request = (hour: string) => b.requestBooking(saraFull, { companionId: hanna.id, venueId: venue.id, category: "COFFEE", startAt: parseAddisLocal(`${day}T${hour}`)!, hours: 2 });

    // Payments off (live pilot): accepting confirms the booking, no payment row exists.
    process.env.PAYMENTS_MODE = "off";
    const direct = await request("10:00");
    await b.respondToBooking(hannaFull, direct.id, true);
    const confirmed = await db.booking.findUniqueOrThrow({ where: { id: direct.id } });
    check("payments off: accept confirms booking, no payment row", confirmed.status === "PAID" && (await db.payment.count({ where: { bookingId: direct.id } })) === 0, confirmed.status);

    // Payments mock: the full escrow path.
    process.env.PAYMENTS_MODE = "mock";
    const booking = await request("15:00");
    check("booking requested", booking.total === 1450, `total ${booking.total}`);
    await b.respondToBooking(hannaFull, booking.id, true);
    await b.markPaid(booking.id, "MOCK", "ref");
    const paid = await db.payment.findUniqueOrThrow({ where: { bookingId: booking.id } });
    check("payment held", paid.status === "HELD" && paid.amount === booking.total, `${paid.status} ${paid.amount}`);
    await db.message.create({ data: { bookingId: booking.id, senderId: sara.id, text: "See you there" } });
    await b.raiseSos(hannaFull, booking.id, 9.0192, 38.7525);
    const alert = await db.safetyAlert.findFirstOrThrow({ where: { bookingId: booking.id } });
    check("SOS saved with location", Math.abs((alert.lat ?? 0) - 9.0192) < 1e-6);
    await b.reportBooking(saraFull, booking.id, "SAFETY", "Test report");
    check("report freezes payment", (await db.payment.findUniqueOrThrow({ where: { bookingId: booking.id } })).status === "FROZEN");
    await b.adminPaymentAction(paid.id, "ADMIN_REFUND");
    check("admin refund", (await db.payment.findUniqueOrThrow({ where: { bookingId: booking.id } })).status === "REFUNDED");
    await fx.cleanup();
    check("fixtures cleaned up", (await db.user.count()) === 0 && (await db.booking.count()) === 0);
    await db.$disconnect();
  } finally {
    await server.stop();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
