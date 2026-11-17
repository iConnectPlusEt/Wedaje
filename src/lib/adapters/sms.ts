// SMS one-time codes. The MVP uses a mock that shows the code on screen in demo mode.
// To go live, add a provider (e.g. an Ethio Telecom or Safaricom bulk SMS gateway) here.
import { randomInt } from "node:crypto";

export function generateCode(): string {
  return String(randomInt(100000, 1000000));
}

export async function sendCode(destination: string, code: string): Promise<{ delivered: boolean; provider: string }> {
  if (process.env.SMS_PROVIDER && process.env.SMS_PROVIDER !== "mock") {
    throw new Error(`SMS provider ${process.env.SMS_PROVIDER} is not configured yet`);
  }
  console.info(`[sms:mock] code for ${destination.slice(0, 4)}***: ${code}`);
  return { delivered: false, provider: "mock" };
}
