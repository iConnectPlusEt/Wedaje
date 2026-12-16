import { siteUrl } from "@/lib/site";

export function emailDeliveryConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM && (process.env.SESSION_SECRET?.length ?? 0) >= 32);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>\"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;",
  })[character]!);
}

/** Send an account recovery link through Resend; no reset token is logged or persisted in plaintext. */
export async function sendPasswordResetEmail(to: string, name: string, token: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("Password reset email is not configured");

  const resetUrl = new URL("/reset-password", siteUrl());
  resetUrl.searchParams.set("token", token);
  const greeting = name.trim() ? `Hi ${name.trim()},` : "Hello,";
  const safeGreeting = escapeHtml(greeting);
  const safeUrl = escapeHtml(resetUrl.toString());
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Reset your Wedaj password",
      text: `${greeting}\n\nWe received a request to reset your Wedaj password. Use this link within 30 minutes:\n${resetUrl}\n\nIf you did not request this, ignore this email. Wedaj will never ask you to send your password or PIN.`,
      html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#18231d;max-width:520px;margin:24px auto;padding:24px;border:1px solid #e4e9e5;border-radius:16px"><p>${safeGreeting}</p><h1 style="font-size:22px">Reset your Wedaj password</h1><p>We received a request to reset your password. This link expires in 30 minutes and can only be used once.</p><p style="margin:28px 0"><a href="${safeUrl}" style="background:#087444;color:white;padding:12px 18px;border-radius:999px;text-decoration:none;font-weight:bold">Choose a new password</a></p><p>If the button does not work, copy this address into your browser:<br><a href="${safeUrl}">${safeUrl}</a></p><p>If you did not request this, ignore this message. Wedaj will never ask you to send your password or PIN.</p></div>`,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
}
