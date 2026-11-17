import { PrismaClient } from "@prisma/client";

// On Netlify the demo uses Netlify Database (Postgres), whose connection string is provided in
// NETLIFY_DB_URL. Everywhere else (local development, tests) it uses SQLite from DATABASE_URL.
// The Postgres build generates its client from prisma/schema.postgres.prisma (see package.json).
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const url = process.env.NETLIFY_DB_URL;
  return url ? new PrismaClient({ datasourceUrl: url }) : new PrismaClient();
}

export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
