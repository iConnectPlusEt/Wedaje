"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

const privateRoutes = [/^\/admin(?:\/|$)/, /^\/guest(?:\/|$)/, /^\/share(?:\/|$)/, /^\/checkin(?:\/|$)/];

function sanitizeEvent(event: BeforeSendEvent): BeforeSendEvent | null {
  try {
    const url = new URL(event.url, window.location.origin);
    if (privateRoutes.some((pattern) => pattern.test(url.pathname))) return null;

    // Keep funnel page views while removing identifiers, invite tokens and query strings.
    const pathname = url.pathname
      .replace(/^(\/companions)\/[^/]+$/, "$1/[id]")
      .replace(/^(\/bookings)\/[^/]+$/, "$1/[id]")
      .replace(/^(\/messages)\/[^/]+$/, "$1/[id]");
    return { ...event, url: `${url.origin}${pathname}` };
  } catch {
    return null;
  }
}

export function VercelAnalytics() {
  return <Analytics mode="production" beforeSend={sanitizeEvent} />;
}
