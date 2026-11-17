import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";
import { USES_TMP_DB } from "./config";

// On hosts with a read-only file system (Netlify), the demo database is copied to /tmp
// on first use. Data there resets whenever the server instance is recycled.
function prepareTmpDatabase() {
  const url = process.env.DATABASE_URL!;
  const target = url.replace(/^file:/, "");
  if (fs.existsSync(target)) return;
  const candidates = [
    path.join(process.cwd(), "prisma", "demo.db"),
    path.join(__dirname, "prisma", "demo.db"),
  ];
  const source = candidates.find((p) => fs.existsSync(p));
  if (!source) throw new Error(`Demo database not found (looked in ${candidates.join(", ")})`);
  fs.copyFileSync(source, target);
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  if (USES_TMP_DB) prepareTmpDatabase();
  return new PrismaClient();
}

export const db = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
