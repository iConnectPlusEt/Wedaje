import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";

// Which database the app talks to:
//  - Local development and tests: SQLite (DATABASE_URL=file:...), the default PrismaClient.
//  - Neon Postgres (DATABASE_URL on *.neon.tech): Prisma through Neon's serverless driver (HTTPS/WebSocket on
//    port 443), which is what Neon recommends for serverless hosts such as Netlify. Use the pooled string.
//  - Any other Postgres: the normal Prisma engine over TCP.
// Hosted builds generate the Prisma client from prisma/schema.postgres.prisma (see "build:netlify").
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Neon's driver talks WebSocket. Node 22 has one built in; older runtimes need the ws package.
if (typeof WebSocket === "undefined") neonConfig.webSocketConstructor = ws;

const isPostgres = (url?: string): url is string => Boolean(url && /^postgres(ql)?:\/\//.test(url));

function isNeonHost(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith(".neon.tech");
  } catch {
    return false;
  }
}

function createClient() {
  // Prefer the explicit app connection so moving from Netlify Database to Supabase
  // cannot silently keep using a stale NETLIFY_DB_URL integration value.
  let url = process.env.DATABASE_URL ?? process.env.NETLIFY_DB_URL;
  if (isPostgres(url)) {
    if (isNeonHost(url)) return new PrismaClient({ adapter: new PrismaNeon({ connectionString: url }) });
    // Vercel functions can scale out quickly, so use Supavisor's transaction
    // pooler. A few client connections per function let concurrent admin
    // dashboard queries finish without waiting behind one Prisma connection.
    if (new URL(url).hostname.endsWith(".pooler.supabase.com")) {
      const pooledUrl = new URL(url);
      pooledUrl.port = "6543";
      pooledUrl.searchParams.set("pgbouncer", "true");
      pooledUrl.searchParams.set("connection_limit", "3");
      pooledUrl.searchParams.set("pool_timeout", "20");
      url = pooledUrl.toString();
    }
    return new PrismaClient({ datasourceUrl: url });
  }
  return new PrismaClient();
}

export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
