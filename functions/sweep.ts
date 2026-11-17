// Neon Function: the safety check-in sweep.
// A companion must tap "I'm OK" halfway through a meeting. If they don't within 15 minutes, the safety team gets a
// MISSED_CHECKIN alert. This runs every minute from a Neon schedule trigger (see neon.ts), so the alert fires even
// when nobody has the website open. It talks to the same Postgres database as the app (DATABASE_URL is injected).
import { Hono } from "hono";
import { Pool } from "pg";
import { attachDatabasePool } from "@neon/functions";
import { parseTriggerDelivery } from "@neon/functions/triggers";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
attachDatabasePool(pool);

// Same rule as sweepMissedCheckins() in src/lib/bookings.ts: halfway point of the meeting plus 15 minutes of grace.
const SWEEP_SQL = `
  INSERT INTO "SafetyAlert" ("id", "bookingId", "userId", "type", "status", "createdAt")
  SELECT 'sa_' || md5(random()::text || b."id"), b."id", b."companionId", 'MISSED_CHECKIN', 'OPEN', now() AT TIME ZONE 'UTC'
  FROM "Booking" b
  WHERE b."status" = 'IN_PROGRESS'
    AND b."safetyCheckinAt" IS NULL
    AND (now() AT TIME ZONE 'UTC') > b."startAt" + (b."hours" * interval '30 minutes') + interval '15 minutes'
    AND NOT EXISTS (SELECT 1 FROM "SafetyAlert" a WHERE a."bookingId" = b."id" AND a."type" = 'MISSED_CHECKIN')
  RETURNING "id", "bookingId"`;

const app = new Hono();

app.get("/health", (c) => c.json({ ok: true, service: "wedaj-safety-sweep" }));

// Only Neon's trigger delivery may call this: parseTriggerDelivery rejects anything else.
app.post("/cron", async (c) => {
  const parsed = await parseTriggerDelivery(c.req.raw);
  if (!parsed.ok) return c.text(parsed.error, parsed.error === "invalid_body" ? 400 : 401);
  const result = await pool.query(SWEEP_SQL);
  console.log(JSON.stringify({ event: "safety-sweep", created: result.rowCount, alerts: result.rows.map((r) => r.id) }));
  return c.json({ ok: true, created: result.rowCount });
});

export default app;
