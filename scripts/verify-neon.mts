// End-to-end proof against a real Neon project: Postgres, Object Storage, AI Gateway, Realtime and Functions.
// Everything it creates is deleted again. Run (loads .env.neon, builds the Postgres Prisma client first):
//   npx prisma generate --schema prisma/schema.postgres.prisma
//   set -a; . ./.env.neon; set +a; NODE_USE_ENV_PROXY=1 npx tsx scripts/verify-neon.mts
//   npx prisma generate     # back to the SQLite client
// Sandboxes that only allow an HTTPS proxy need NODE_USE_ENV_PROXY=1 and NODE_EXTRA_CA_CERTS; normal machines need neither.
import https from "node:https";
import { HttpsProxyAgent } from "https-proxy-agent";

// Only for sandboxes whose network is an HTTPS proxy: the `ws` package (used by direct Realtime subscriptions) has no
// proxy support and opens its own TLS socket, so add the proxy agent to its HTTPS request. Normal machines skip this.
if (process.env.HTTPS_PROXY) {
  const agent = new HttpsProxyAgent(process.env.HTTPS_PROXY);
  const original = https.request.bind(https) as (...a: unknown[]) => unknown;
  (https as unknown as { request: unknown }).request = (...args: unknown[]) => {
    const options = args[0] as { agent?: unknown; createConnection?: unknown } | undefined;
    if (options && typeof options === "object" && !options.agent) {
      options.agent = agent;
      delete options.createConnection;
    }
    return original(...args);
  };
}

type Status = "PASS" | "FAIL" | "BLOCKED";
const results: { service: string; check: string; status: Status; detail?: string }[] = [];
function record(service: string, check: string, status: Status, detail = "") {
  results.push({ service, check, status, detail });
  console.log(`${status.padEnd(7)} [${service}] ${check}${detail ? ` (${detail})` : ""}`);
}
const waitFor = async (cond: () => boolean | Promise<boolean>, ms: number, step = 500) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await cond()) return true;
    await new Promise((r) => setTimeout(r, step));
  }
  return false;
};
async function guard(service: string, check: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    record(service, check, "FAIL", (e instanceof Error ? e.message : String(e)).split("\n")[0].slice(0, 200));
  }
}

const { db } = await import("../src/lib/db");
const bookings = await import("../src/lib/bookings");
const { parseAddisLocal } = await import("../src/lib/time");
const { bookingMessagesQuery, createDirectRealtime } = await import("../src/lib/realtime");
const storage = await import("../src/lib/adapters/id-check");
const { moderateMessage } = await import("../src/lib/ai-moderation");

const { makeFixtures } = await import("../tests/support/fixtures");
process.env.PAYMENTS_MODE = "mock"; // exercise the escrow path
const created = { bookingIds: [] as string[], keys: [] as string[] };
// The live database has no demo accounts: this script creates its own temporary people and venue, and deletes them at the end.
const fx = makeFixtures(db);
const saraRow = await fx.user({ name: "Fixture customer" });
const hannaRow = await fx.user({ name: "Fixture companion", role: "COMPANION", rate: 600 });
const sara = await db.user.findUniqueOrThrow({ where: { id: saraRow.id }, include: { profile: true } });
const hanna = await db.user.findUniqueOrThrow({ where: { id: hannaRow.id }, include: { profile: true } });
const venue = await fx.venue();

try {
  // ---------------------------------------------------------------- 1. POSTGRES
  await guard("postgres", "database reachable and migrated", async () => {
    const migrations = (await db.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) AS n FROM "_wedaj_migrations"`))[0].n;
    const demo = await db.user.count({ where: { id: { startsWith: "usr_" } } });
    record("postgres", "database reachable and migrated, no demo accounts", Number(migrations) >= 3 && demo === 0 ? "PASS" : "FAIL", `${migrations} migrations applied, ${demo} demo accounts`);
  });
  let bookingId = "";
  await guard("postgres", "booking flow on Neon", async () => {
    const day = new Date(Date.now() + 3 * 3600_000 + 5 * 86400_000).toISOString().slice(0, 10);
    const b = await bookings.requestBooking(sara, { companionId: hanna.id, venueId: venue.id, category: "COFFEE", startAt: parseAddisLocal(`${day}T14:00`)!, hours: 2 });
    bookingId = b.id;
    created.bookingIds.push(b.id);
    await bookings.respondToBooking(hanna, b.id, true);
    await bookings.markPaid(b.id, "MOCK", "verify-neon");
    const pay = await db.payment.findUniqueOrThrow({ where: { bookingId: b.id } });
    await bookings.reportBooking(sara, b.id, "SAFETY", "verify-neon test report");
    const frozen = (await db.payment.findUniqueOrThrow({ where: { bookingId: b.id } })).status;
    record("postgres", "booking flow on Neon", pay.status === "HELD" && pay.amount === 1450 && frozen === "FROZEN" ? "PASS" : "FAIL", `total ${pay.amount}, held then ${frozen}`);
  });

  // ---------------------------------------------------------------- 2. OBJECT STORAGE
  await guard("object-storage", "upload, read back, delete", async () => {
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    const mode = storage.storageMode();
    const name = await storage.storeVerificationImage(new File([png], "id.png", { type: "image/png" }));
    created.keys.push(name);
    const back = await storage.readVerificationImage(name);
    const same = back !== null && Buffer.compare(back.data, png) === 0 && back.type === "image/png";
    await storage.deleteVerificationImage(name);
    const gone = (await storage.readVerificationImage(name)) === null;
    record("object-storage", "upload, read back, delete", mode === "neon-object-storage" && same && gone ? "PASS" : "FAIL", `mode ${mode}, ${png.length} bytes round-tripped: ${same}, deleted: ${gone}`);
  });

  // ---------------------------------------------------------------- 3. AI GATEWAY
  await guard("ai-gateway", "gateway reachable and moderation", async () => {
    const base = process.env.NEON_AI_GATEWAY_BASE_URL!;
    const res = await fetch(`${base}/v1/models`, { headers: { Authorization: `Bearer ${process.env.NEON_AI_GATEWAY_TOKEN}` } });
    const body = (await res.json()) as { data?: { id: string; enabled?: boolean; unavailable_reason?: string }[] };
    const models = body.data ?? [];
    const enabled = models.filter((m) => m.enabled !== false);
    record("ai-gateway", "token accepted, model catalog returned", res.ok && models.length > 0 ? "PASS" : "FAIL", `HTTP ${res.status}, ${models.length} models, ${enabled.length} enabled`);
    const polite = await moderateMessage("See you at the cafe at 3, I will wear a green scarf.");
    const bad = await moderateMessage("Come to my hotel room tonight, I will pay you extra.");
    if (enabled.length === 0) {
      const reason = models[0]?.unavailable_reason ?? "no models enabled";
      record("ai-gateway", "AI moderation flags a bad message", "BLOCKED", `${reason}: add a card and buy AI Gateway credits in the Neon billing page`);
      record("ai-gateway", "moderation fails open (message still goes through)", !polite.flagged && !bad.flagged && Boolean(bad.skipped) ? "PASS" : "FAIL", `skipped: ${bad.skipped}`);
    } else {
      record("ai-gateway", "AI moderation flags a bad message", bad.flagged && !polite.flagged ? "PASS" : "FAIL", `bad: ${bad.labels.join(",") || "none"}; polite: ${polite.labels.join(",") || "none"}`);
    }
  });

  // ---------------------------------------------------------------- 4. REALTIME
  await guard("realtime", "live chat query pushes a new message", async () => {
    const rt = createDirectRealtime();
    try {
      const sub = await rt.subscribe(bookingMessagesQuery(bookingId, sara.id, false));
      let rows: { text: string }[] = [];
      let status = "";
      sub.onChange((snap: { status: string; data?: { text: string }[] }) => {
        status = snap.status;
        if (snap.data) rows = snap.data;
      });
      const live = await waitFor(() => status === "live", 20000);
      const before = rows.length;
      const t0 = Date.now();
      await db.message.create({ data: { bookingId, senderId: hanna.id, text: "realtime check" } });
      const got = await waitFor(() => rows.some((r) => r.text === "realtime check"), 15000, 100);
      record("realtime", "live chat query pushes a new message", live && got ? "PASS" : "FAIL", `status ${status}, ${before} rows before, pushed in ${Date.now() - t0} ms`);
      // A blocked message from the other person must NOT reach this viewer's query.
      await db.message.create({ data: { bookingId, senderId: hanna.id, text: "call me 0911234567", blocked: true } });
      await new Promise((r) => setTimeout(r, 2500));
      record("realtime", "blocked messages stay hidden from the other person", live && got && !rows.some((r) => r.text.includes("0911")) ? "PASS" : "FAIL", `${rows.length} rows visible`);
      sub.unsubscribe?.();
    } finally {
      await rt.close();
    }
  });

  // ---------------------------------------------------------------- 5. FUNCTIONS
  const fnUrl = `https://${process.env.NEON_BRANCH_ID}-sweep${process.env.NEON_FUNCTION_HOST_SUFFIX}`;
  await guard("functions", "deployed function answers", async () => {
    const health = await fetch(`${fnUrl}/health`);
    const anon = await fetch(`${fnUrl}/cron`, { method: "POST" });
    record("functions", "deployed function answers and rejects non-trigger calls", health.status === 200 && anon.status === 401 ? "PASS" : "FAIL", `GET /health ${health.status}, POST /cron without delivery ${anon.status}`);
  });
  await guard("functions", "schedule trigger runs the sweep", async () => {
    // An in-progress meeting whose halfway safety check-in is overdue. The function should raise MISSED_CHECKIN on its own.
    const b = await db.booking.create({
      data: {
        customerId: sara.id, companionId: hanna.id, venueId: venue.id, category: "COFFEE",
        startAt: new Date(Date.now() - 3 * 3600_000), hours: 2, companionFee: 1200, serviceFee: 50, transportFee: 200, total: 1450,
        status: "IN_PROGRESS", customerCheckinAt: new Date(), companionCheckinAt: new Date(),
      },
    });
    created.bookingIds.push(b.id);
    const t0 = Date.now();
    const fired = await waitFor(async () => (await db.safetyAlert.count({ where: { bookingId: b.id, type: "MISSED_CHECKIN" } })) > 0, 180000, 5000);
    record("functions", "schedule trigger runs the sweep", fired ? "PASS" : "FAIL", fired ? `alert created by the function after ${Math.round((Date.now() - t0) / 1000)} s` : "no alert within 3 minutes");
  });
} finally {
  // ---------------------------------------------------------------- cleanup
  await fx.cleanup().catch((e) => console.log("cleanup problem:", e instanceof Error ? e.message : e));
  for (const k of created.keys) await storage.deleteVerificationImage(k).catch(() => {});
  const left = (await db.booking.count({ where: { id: { in: created.bookingIds } } })) + (await db.user.count({ where: { id: { startsWith: "fx_" } } }));
  console.log(`\ncleanup: ${created.bookingIds.length} test bookings and the temporary people removed, ${left} rows left`);
  await db.$disconnect();
}

const counts = { PASS: 0, FAIL: 0, BLOCKED: 0 };
for (const r of results) counts[r.status]++;
console.log(`\nSUMMARY: ${counts.PASS} passed, ${counts.FAIL} failed, ${counts.BLOCKED} blocked`);
process.exit(counts.FAIL > 0 ? 1 : 0);
