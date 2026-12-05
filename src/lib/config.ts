import path from "node:path";

export const DEMO_MODE = process.env.DEMO_MODE === "true";

/** True on serverless hosts, where only /tmp is writable and it is not shared between servers. */
const SERVERLESS = Boolean(process.env.NETLIFY || process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? (SERVERLESS ? "/tmp/wedaj-uploads" : path.join(process.cwd(), "uploads"));

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export type PaymentsMode = "chapa" | "mock" | "off";

/**
 * How money is handled:
 *  - "chapa": real online payments held in escrow (when CHAPA_SECRET_KEY is set)
 *  - "mock":  simulated payments, for demos and tests
 *  - "off":   Wedaj does not collect money; people pay their companion directly (the safe default for a pilot)
 * Override with PAYMENTS_MODE=mock|off.
 */
export function paymentsMode(): PaymentsMode {
  if (process.env.CHAPA_SECRET_KEY) return "chapa";
  const forced = process.env.PAYMENTS_MODE;
  if (forced === "mock" || forced === "off") return forced;
  return process.env.DEMO_MODE === "true" ? "mock" : "off";
}

/** Sign-up asks for a one-time code unless SIGNUP_VERIFICATION=none (pilot: every account still needs an ID check by the safety team). */
export function signupNeedsCode(): boolean {
  return process.env.SIGNUP_VERIFICATION !== "none";
}
