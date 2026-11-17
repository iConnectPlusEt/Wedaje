import path from "node:path";

const dbUrl = process.env.DATABASE_URL ?? "file:./dev.db";

/** True when running from a throwaway copy of the demo database (e.g. on Netlify). */
export const USES_TMP_DB = dbUrl.startsWith("file:/tmp/");

export const DEMO_MODE = process.env.DEMO_MODE === "true";

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? (USES_TMP_DB ? "/tmp/wedaj-uploads" : path.join(process.cwd(), "uploads"));

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
