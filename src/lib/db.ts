import { PrismaClient } from "@prisma/client";

// Local development and tests use SQLite (DATABASE_URL=file:...). A hosted deployment uses PostgreSQL:
// DATABASE_URL (or NETLIFY_DB_URL) holds the connection string, and the build generates the Prisma client
// from prisma/schema.postgres.prisma (see "build:netlify" in package.json).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Neon's pooled endpoints sit behind PgBouncer, which Prisma needs to be told about. */
function withPoolerFlags(url: string): string {
  if (!url.includes("-pooler.") || url.includes("pgbouncer=")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}pgbouncer=true&connect_timeout=15`;
}

function createClient() {
  const url = process.env.NETLIFY_DB_URL ?? process.env.DATABASE_URL;
  if (url && /^postgres(ql)?:\/\//.test(url)) return new PrismaClient({ datasourceUrl: withPoolerFlags(url) });
  return new PrismaClient();
}

export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
