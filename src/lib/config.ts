import path from "node:path";

export const DEMO_MODE = process.env.DEMO_MODE === "true";

/** True on serverless hosts, where only /tmp is writable and it is not shared between servers. */
const SERVERLESS = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME);

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? (SERVERLESS ? "/tmp/wedaj-uploads" : path.join(process.cwd(), "uploads"));

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
