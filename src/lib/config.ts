import path from "node:path";

export const DEMO_MODE = process.env.DEMO_MODE === "true";

/** True on serverless hosts, where only /tmp is writable and it is not shared between servers. */
const SERVERLESS = Boolean(process.env.NETLIFY || process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? (SERVERLESS ? "/tmp/wedaj-uploads" : path.join(process.cwd(), "uploads"));

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export type PaymentsMode = "cbe" | "chapa" | "mock" | "off";

/**
 * How money is handled:
 *  - "cbe": customers transfer to Wedaj; an admin confirms deposits and records manual payouts
 *  - "chapa": online checkout through Chapa
 *  - "mock":  simulated payments, for demos and tests
 *  - "off":   Wedaj does not collect money; people pay their companion directly (the safe default for a pilot)
 * Override with PAYMENTS_MODE=cbe|mock|off.
 */
export function paymentsMode(): PaymentsMode {
  if (process.env.PAYMENTS_MODE === "cbe" || (process.env.CBE_ACCOUNT_NAME && process.env.CBE_ACCOUNT_NUMBER)) return "cbe";
  if (process.env.CHAPA_SECRET_KEY) return "chapa";
  const forced = process.env.PAYMENTS_MODE;
  if (forced === "mock" || forced === "off") return forced;
  return process.env.DEMO_MODE === "true" ? "mock" : "off";
}

/** Public receiving details shown only on a customer's accepted booking. Configure in the host environment. */
export function cbePaymentDetails() {
  return {
    accountName: process.env.CBE_ACCOUNT_NAME?.trim() ?? "",
    accountNumber: process.env.CBE_ACCOUNT_NUMBER?.trim() ?? "",
  };
}

/** Sign-up asks for a one-time code unless SIGNUP_VERIFICATION=none (pilot: every account still needs an ID check by the safety team). */
export function signupNeedsCode(): boolean {
  return process.env.SIGNUP_VERIFICATION !== "none";
}
