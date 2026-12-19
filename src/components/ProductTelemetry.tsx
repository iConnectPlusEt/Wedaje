"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { PRODUCT_ANALYTICS_TARGETS, type ProductAnalyticsTarget } from "@/lib/product-analytics-targets";

type ProductEvent = "page_view" | "click" | "control_change" | "form_start" | "form_submit" | "form_success" | "form_invalid" | "form_stuck" | "rage_click" | "page_exit" | "push_on" | "push_off" | "install_accept";
type Target = ProductAnalyticsTarget;
type Device = "mobile" | "tablet" | "desktop";
type Pending = { event: ProductEvent; route: string; target?: Target; device: Device; durationMs?: number };

const validTargets = new Set<string>(PRODUCT_ANALYTICS_TARGETS);
const queue: Pending[] = [];
let flushTimer: ReturnType<typeof setTimeout> | undefined;
let sessionKey: string | null = null;
let lastInstallTrackedAt = 0;

function cleanRoute(path: string): string {
  if (path === "/") return "/";
  if (/^\/companions\/[^/]+\/?$/.test(path)) return "/companions/[id]";
  if (/^\/bookings\/[^/]+\/?$/.test(path)) return "/bookings/[id]";
  if (/^\/messages\/[^/]+\/?$/.test(path)) return "/messages/[id]";
  const route = path.replace(/\/$/, "") || "/";
  const allowed = new Set(["/signup", "/signup/code", "/login", "/forgot", "/reset-password", "/preferences", "/companions", "/become-companion", "/verify", "/verification", "/messages", "/dashboard", "/dashboard/earnings", "/profile", "/how-it-works", "/experiences", "/safety", "/request", "/places/new", "/earn", "/about", "/about-the-job", "/contact", "/terms", "/privacy", "/photo"]);
  return allowed.has(route) ? route : "/other";
}

function deviceType(): Device {
  const ua = navigator.userAgent;
  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/android|iphone|ipod|mobile/i.test(ua)) return "mobile";
  return "desktop";
}

function currentSession(): string {
  if (sessionKey) return sessionKey;
  try {
    sessionKey = sessionStorage.getItem("wedaj.analytics.session") ?? crypto.randomUUID();
    sessionStorage.setItem("wedaj.analytics.session", sessionKey);
  } catch { sessionKey = crypto.randomUUID(); }
  return sessionKey;
}

function flush() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = undefined;
  if (!queue.length) return;
  const events = queue.splice(0, 20);
  const body = JSON.stringify({ sessionKey: currentSession(), events });
  void fetch("/api/product-events", { method: "POST", headers: { "Content-Type": "application/json" }, body, credentials: "same-origin", keepalive: true }).catch(() => {});
  if (queue.length) flushTimer = setTimeout(flush, 100);
}

function record(event: ProductEvent, route = cleanRoute(window.location.pathname), target?: Target, durationMs?: number) {
  queue.push({ event, route, ...(target ? { target } : {}), device: deviceType(), ...(durationMs === undefined ? {} : { durationMs }) });
  if (queue.length >= 20) flush();
  else if (!flushTimer) flushTimer = setTimeout(flush, 5_000);
}

/** Sends one event from an explicit successful action (for example a saved push subscription). */
export function trackProductEvent(event: ProductEvent, target?: Target) {
  if (typeof window !== "undefined") {
    if (event === "install_accept") lastInstallTrackedAt = Date.now();
    record(event, cleanRoute(window.location.pathname), target ?? (event === "push_on" ? "notification_enable" : event === "push_off" ? "notification_disable" : "install_app"));
  }
}

function namedTarget(element: Element): Target {
  const named = element.getAttribute("data-analytics-event");
  if (named && validTargets.has(named as Target)) return named as Target;
  if (element instanceof HTMLAnchorElement) {
    const destination = cleanRoute(new URL(element.href, window.location.origin).pathname);
    const linkTargets: Record<string, Target> = {
      "/": "link_home", "/signup": "link_signup", "/signup/code": "link_signup_code", "/login": "link_login",
      "/forgot": "link_forgot_password", "/reset-password": "link_reset_password", "/preferences": "link_preferences",
      "/companions": "link_companions", "/companions/[id]": "link_companion_profile", "/become-companion": "link_become_companion",
      "/verify": "link_verify", "/verification": "link_verification", "/bookings/[id]": "link_booking", "/messages": "link_messages",
      "/messages/[id]": "link_conversation", "/dashboard": "link_dashboard", "/profile": "link_profile", "/how-it-works": "link_how_it_works",
      "/experiences": "link_experiences", "/safety": "link_safety", "/request": "link_request", "/earn": "link_earn",
      "/about": "link_about", "/about-the-job": "link_about_the_job", "/contact": "link_contact", "/terms": "link_terms", "/privacy": "link_privacy", "/places/new": "link_places", "/photo": "link_photo", "/dashboard/earnings": "link_dashboard_earnings",
      "/other": "link_other",
    };
    return linkTargets[destination] ?? "link_other";
  }
  return "button";
}

function formTarget(form: HTMLFormElement): Target | null {
  const value = form.dataset.analyticsForm;
  return value && validTargets.has(`${value}_form` as Target) ? `${value}_form` as Target : null;
}

export function ProductTelemetry() {
  const pathname = usePathname();

  useEffect(() => {
    const rawPath = window.location.pathname;
    if (["/admin", "/guest", "/share", "/checkin"].some((p) => rawPath === p || rawPath.startsWith(`${p}/`))) return;
    const route = cleanRoute(pathname || window.location.pathname);

    currentSession();
    record("page_view", route);
    const enteredAt = Date.now();
    const formTimers = new WeakMap<HTMLFormElement, ReturnType<typeof setTimeout>>();
    const formStartedAt = new WeakMap<HTMLFormElement, number>();
    const activeTimers = new Set<ReturnType<typeof setTimeout>>();
    const formStarted = new WeakSet<HTMLFormElement>();
    const invalidAt = new WeakMap<HTMLFormElement, number>();
    const clickHistory = new Map<string, { at: number; count: number; reported: boolean }>();
    let pageExitRecorded = false;
    try {
      const pending = JSON.parse(sessionStorage.getItem("wedaj.analytics.pendingForm") ?? "null") as { route?: string; target?: string } | null;
      if (pending?.route && pending.target && validTargets.has(pending.target as Target)) {
        if (new URLSearchParams(window.location.search).has("error")) record("form_invalid", pending.route, pending.target as Target);
        else if (new URLSearchParams(window.location.search).has("notice") || route !== pending.route) record("form_success", pending.route, pending.target as Target);
      }
      if (pending) sessionStorage.removeItem("wedaj.analytics.pendingForm");
    } catch { /* analytics storage is optional */ }

    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("a[href],button,[role=button],input[type=submit],summary[data-analytics-event]") : null;
      if (!target || (target instanceof HTMLButtonElement && target.disabled)) return;
      const action = namedTarget(target);
      record("click", route, action);
      if (action === "button" || action === "link") return;
      const key = `${route}:${action}`;
      const now = Date.now();
      const previous = clickHistory.get(key);
      const next = previous && now - previous.at < 8000 ? { at: now, count: previous.count + 1, reported: previous.reported } : { at: now, count: 1, reported: false };
      clickHistory.set(key, next);
      if (next.count >= 4 && !next.reported) {
        next.reported = true;
        record("rage_click", route, action);
      }
    };
    const onControlChange = (event: Event) => {
      const control = event.target instanceof Element ? event.target.closest("select[data-analytics-event],input[type=checkbox][data-analytics-event],input[type=radio][data-analytics-event]") : null;
      if (!control) return;
      const action = control.getAttribute("data-analytics-event");
      if (action && validTargets.has(action)) record("control_change", route, action as Target);
    };
    const onFocus = (event: FocusEvent) => {
      const field = event.target instanceof Element ? event.target : null;
      const form = field?.closest("form[data-analytics-form]") as HTMLFormElement | null;
      if (!form || formStarted.has(form)) return;
      const target = formTarget(form);
      if (!target) return;
      formStarted.add(form);
      record("form_start", route, target);
      formStartedAt.set(form, Date.now());
      const timer = setTimeout(() => {
        activeTimers.delete(timer);
        if (document.visibilityState === "visible") record("form_stuck", route, target, Date.now() - (formStartedAt.get(form) ?? enteredAt));
      }, 90_000);
      activeTimers.add(timer);
      formTimers.set(form, timer);
    };
    const onInvalid = (event: Event) => {
      const form = (event.target instanceof Element ? event.target.closest("form[data-analytics-form]") : null) as HTMLFormElement | null;
      const target = form && formTarget(form);
      if (!form || !target) return;
      const now = Date.now();
      if (now - (invalidAt.get(form) ?? 0) < 3000) return;
      invalidAt.set(form, now);
      record("form_invalid", route, target);
    };
    const onSubmit = (event: Event) => {
      const form = event.target instanceof HTMLFormElement ? event.target : null;
      const target = form && formTarget(form);
      if (!form || !target) return;
      const timer = formTimers.get(form);
      if (timer) { clearTimeout(timer); activeTimers.delete(timer); }
      record("form_submit", route, target);
      try { sessionStorage.setItem("wedaj.analytics.pendingForm", JSON.stringify({ route, target })); } catch { /* analytics storage is optional */ }
    };
    const onPageHide = () => {
      if (pageExitRecorded) return;
      pageExitRecorded = true;
      record("page_exit", route, undefined, Date.now() - enteredAt);
      flush();
    };
    const onInstalled = () => {
      if (Date.now() - lastInstallTrackedAt > 30_000) record("install_accept", route, "install_app");
    };

    document.addEventListener("click", onClick, true);
    document.addEventListener("change", onControlChange, true);
    document.addEventListener("focusin", onFocus, true);
    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("submit", onSubmit, true);
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("change", onControlChange, true);
      document.removeEventListener("focusin", onFocus, true);
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("pagehide", onPageHide);
      window.removeEventListener("appinstalled", onInstalled);
      if (!pageExitRecorded) {
        pageExitRecorded = true;
        record("page_exit", route, undefined, Date.now() - enteredAt);
      }
      // Route changes also run this cleanup. Keep queued events so a new page
      // view can be batched with them; the pagehide handler flushes on real exit.
      for (const timer of activeTimers) clearTimeout(timer);
    };
  }, [pathname]);

  return null;
}
