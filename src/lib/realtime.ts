// Neon Realtime: live queries. The server defines a read-only SQL query, seals it with NEON_REALTIME_SECRET and hands
// the sealed query to a browser that is allowed to see it; the browser subscribes over a WebSocket and gets the rows
// plus every later change. Used for the booking chat (replaces polling when available).
import { createRealtime, rawSql } from "@neon/realtime/server";

export type LiveMessage = { id: string; bookingId: string; senderId: string; text: string; blocked: boolean; createdAt: Date };

function activeDatabaseUrl(): string {
  return process.env.DATABASE_URL ?? process.env.NETLIFY_DB_URL ?? "";
}

export function realtimeEnabled(): boolean {
  const db = activeDatabaseUrl();
  let isNeon = false;
  try {
    isNeon = new URL(db).hostname.endsWith(".neon.tech");
  } catch {
    // Invalid or missing database URLs leave realtime disabled; chat continues polling.
  }
  return Boolean(isNeon && process.env.NEON_REALTIME_URL && process.env.NEON_REALTIME_SECRET);
}

export function realtimeDatabaseName(): string {
  const db = activeDatabaseUrl();
  try {
    return decodeURIComponent(new URL(db).pathname.slice(1)) || "neondb";
  } catch {
    return "neondb";
  }
}

let server: ReturnType<typeof createRealtime> | undefined;
export function getRealtime() {
  return (server ??= createRealtime({ secret: process.env.NEON_REALTIME_SECRET!, db: realtimeDatabaseName() }));
}

/** A server that can also subscribe by itself (trusted backend code, tests, workers). Browsers never get this. */
export function createDirectRealtime() {
  return createRealtime({ url: process.env.NEON_REALTIME_URL!, secret: process.env.NEON_REALTIME_SECRET!, db: realtimeDatabaseName() });
}

/**
 * The messages a person may see in a booking. Authorization lives in the query itself: the API route only seals it
 * for the two people in the booking and for admins. Blocked messages (contact details) are visible to their sender
 * and to admins only.
 */
export function bookingMessagesQuery(bookingId: string, viewerId: string, isAdmin: boolean) {
  const columns = `"id", "bookingId", "senderId", "text", "blocked", "createdAt"`;
  if (isAdmin) {
    return rawSql<LiveMessage>(`SELECT ${columns} FROM "Message" WHERE "bookingId" = $1 ORDER BY "createdAt" ASC LIMIT 200`, [bookingId]);
  }
  return rawSql<LiveMessage>(
    `SELECT ${columns} FROM "Message" WHERE "bookingId" = $1 AND ("blocked" = false OR "senderId" = $2) ORDER BY "createdAt" ASC LIMIT 200`,
    [bookingId, viewerId],
  );
}
