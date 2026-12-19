// Applies the SQL files in db/migrations to a PostgreSQL database, in name order, once each.
// Used by the Netlify build (see "build:netlify" in package.json) and by scripts/verify-postgres.mts.
// Applied files are recorded in the table _wedaj_migrations. Never edit a file that has been applied;
// add a new one instead.
//
// Connection (first one set): DIRECT_URL / DATABASE_URL_DIRECT / DATABASE_URL_UNPOOLED (direct or session pooler for migrations), DATABASE_URL.
// Neon hosts are reached with Neon's serverless driver (HTTPS/WebSocket on port 443); other hosts use pg over TCP.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";
import { Client as NeonClient } from "@neondatabase/serverless";

const MIGRATIONS_DIR = fileURLToPath(new URL("../db/migrations", import.meta.url));

export async function applyMigrations(connectionString, dir = MIGRATIONS_DIR, log = console.log) {
  const isNeon = new URL(connectionString).hostname.endsWith(".neon.tech");
  const isSupabasePooler = new URL(connectionString).hostname.endsWith(".pooler.supabase.com");
  const pgConnectionString = isSupabasePooler
    ? (() => {
        const url = new URL(connectionString);
        // node-postgres reads sslmode=require as certificate verification, while Prisma
        // accepts it with its default sslaccept setting. Use Supavisor's transaction
        // pooler to avoid the session pooler's low concurrent-client cap, and supply the
        // Supabase CA explicitly.
        url.port = "6543";
        for (const key of ["sslmode", "sslcert", "sslrootcert", "sslkey", "pgbouncer", "connection_limit", "pool_timeout"]) {
          url.searchParams.delete(key);
        }
        return url.toString();
      })()
    : connectionString;
  const client = isNeon
    ? new NeonClient({ connectionString })
    : new pg.Client({
        connectionString: pgConnectionString,
        ssl: isSupabasePooler
          ? { ca: readFileSync(new URL("../certs/supabase-root-ca.pem", import.meta.url), "utf8"), rejectUnauthorized: true }
          : undefined,
      });
  await client.connect();
  try {
    await client.query("CREATE TABLE IF NOT EXISTS _wedaj_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
    const done = new Set((await client.query("SELECT name FROM _wedaj_migrations")).rows.map((r) => r.name));
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    let applied = 0;
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = readFileSync(path.join(dir, file), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO _wedaj_migrations (name) VALUES ($1)", [file]);
        await client.query("COMMIT");
      } catch (e) {
        await client.query("ROLLBACK");
        throw new Error(`Migration ${file} failed: ${e.message}`);
      }
      applied++;
      log(`[migrate] applied ${file}`);
    }
    log(`[migrate] ${applied} applied, ${files.length - applied} already up to date`);
    return applied;
  } finally {
    await client.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Don't make every Vercel deployment open an extra database client just to
  // discover there are no migrations. Apply explicitly for schema releases:
  // APPLY_DB_MIGRATIONS=true node scripts/apply-migrations.mjs
  if (process.env.VERCEL === "1" && process.env.APPLY_DB_MIGRATIONS !== "true") {
    console.log("[migrate] skipped on Vercel build; run explicitly when schema migrations are needed");
    process.exit(0);
  }
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url || !/^postgres(ql)?:\/\//.test(url)) {
    if (process.env.NETLIFY || process.env.VERCEL) {
      console.error("[migrate] DATABASE_URL must be a PostgreSQL connection string (for example from Neon). Set it in the hosting project's environment variables.");
      process.exit(1);
    }
    console.log("[migrate] DATABASE_URL is not a PostgreSQL URL, skipping.");
    process.exit(0);
  }
  applyMigrations(url).catch((e) => {
    console.error(`[migrate] ${e.message}`);
    process.exit(1);
  });
}
