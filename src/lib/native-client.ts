"use client";

// Native app (Android/iOS) notification helpers, used by the install-only parts of the UI.
// Everything is guarded so it is inert on the web and during server rendering: the Capacitor
// plugins are imported lazily and only touched inside the installed app.
//
// The tone is deliberately gentle: we never ask for permission on launch. The device token is
// only registered after the person taps "Turn on notifications", and it is just as easy to turn off.

import { Capacitor } from "@capacitor/core";

const FLAG = "wedaj.nativePush"; // "on" once the person opted in on this device

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function nativePlatform(): "android" | "ios" | null {
  const p = Capacitor.getPlatform();
  return p === "android" || p === "ios" ? p : null;
}

function wants(): boolean {
  try {
    return localStorage.getItem(FLAG) === "on";
  } catch {
    return false;
  }
}

function remember(on: boolean) {
  try {
    if (on) localStorage.setItem(FLAG, "on");
    else localStorage.removeItem(FLAG);
  } catch { /* private mode */ }
}

async function postToken(token: string) {
  const platform = nativePlatform();
  if (!platform) return;
  await fetch("/api/native-push", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, platform }),
  }).catch(() => {});
}

let listenersReady = false;

/**
 * Sets up the one-time listeners inside the installed app: the notification channel, the token
 * handler (saves the token on the server), and tap handling (opens the right page). If the person
 * had already turned notifications on and still allows them, the token is quietly refreshed —
 * no prompt is ever shown here.
 */
export async function initNativeNotifications(): Promise<void> {
  if (!isNativeApp() || listenersReady) return;
  listenersReady = true;
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");

    if (nativePlatform() === "android") {
      await PushNotifications.createChannel({
        id: "wedaj",
        name: "Wedaj",
        description: "Bookings, messages and safety alerts",
        importance: 4,
        visibility: 1,
      }).catch(() => {});
    }

    await PushNotifications.addListener("registration", (t) => { void postToken(t.value); });
    await PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
      const url = action.notification?.data?.url;
      if (typeof url === "string" && url.startsWith("/")) window.location.assign(url);
    });

    // Refresh the token only if they already opted in and permission is still granted.
    if (wants()) {
      const perm = await PushNotifications.checkPermissions();
      if (perm.receive === "granted") await PushNotifications.register();
    }
  } catch { /* plugin missing or not configured: stay quiet */ }
}

/** Asks permission (only now), registers for push, and remembers the choice. */
export async function enableNativePush(): Promise<"on" | "blocked" | "off"> {
  if (!isNativeApp()) return "off";
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    let perm = await PushNotifications.checkPermissions();
    if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") {
      perm = await PushNotifications.requestPermissions();
    }
    if (perm.receive !== "granted") return "blocked";
    remember(true);
    await PushNotifications.register();
    return "on";
  } catch {
    return "off";
  }
}

/** Stops notifications on this device and forgets its tokens on the server. */
export async function disableNativePush(): Promise<void> {
  remember(false);
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    await PushNotifications.unregister().catch(() => {});
  } catch { /* ignore */ }
  await fetch("/api/native-push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) }).catch(() => {});
}

/** What the toggle should show right now inside the app. */
export async function nativePushState(): Promise<"on" | "off" | "blocked"> {
  if (!isNativeApp()) return "off";
  try {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    const perm = await PushNotifications.checkPermissions();
    if (perm.receive === "denied") return "blocked";
    return wants() && perm.receive === "granted" ? "on" : "off";
  } catch {
    return "off";
  }
}
